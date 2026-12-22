import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CalendarRange,
  Clock,
  PhoneCall,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import type { CalloutRecord } from '../../types';
import {
  AssetAuditSummary,
  AuditTimelineEvent,
  formatDurationCompact,
} from '../../utils/maintenanceAuditTrail';

export type TimelineFilter = 'all' | 'callout' | 'reactive' | 'ppm';

interface VisualWorkHistoryTimelineProps {
  summary: AssetAuditSummary;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
}

interface MonthlyHistoryBarDatum {
  monthKey: string; // YYYY-MM
  shortLabel: string; // e.g. "Jan" or "Jan '26"
  fullLabel: string; // e.g. "January 2026"
  callout: number;
  reactive: number;
  ppm: number;
  total: number;
}

interface TimelineMonthGroup {
  monthKey: string;
  monthLabel: string;
  calloutCount: number;
  reactiveCount: number;
  ppmCount: number;
  items: Array<{
    event: AuditTimelineEvent;
    dayLabel: string;
    yearLabel: string;
    gapToPreviousLabel: string | null;
  }>;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseDateSafe(input: string | undefined | null): Date | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthFull(date: Date): string {
  return `${MONTH_FULL[date.getMonth()]} ${date.getFullYear()}`;
}

function formatDayMonth(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function formatGapBetweenDates(newerMs: number, olderMs: number): string | null {
  const diffDays = Math.round((newerMs - olderMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Same day';
  if (diffDays === 1) return '1 day later';
  if (diffDays < 30) return `${diffDays}d later`;
  const months = Math.round(diffDays / 30);
  return months === 1 ? '1 mo later' : `${months} mos later`;
}

interface MiniChartTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthlyHistoryBarDatum }>;
}

const HistoryBarTooltip: React.FC<MiniChartTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-2.5 text-xs min-w-[175px]">
      <div className="font-bold text-slate-900 dark:text-white mb-1.5">{row.fullLabel}</div>
      <div className="space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between gap-3">
          <span className="font-sans text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-red-600 inline-block" />
            Callouts
          </span>
          <span className="font-bold text-red-700 dark:text-rose-400">{row.callout}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-sans text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" />
            In-House Jobs
          </span>
          <span className="font-bold text-amber-700 dark:text-amber-400">{row.reactive}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-sans text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-emerald-600 inline-block" />
            PPM Logs
          </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400">{row.ppm}</span>
        </div>
      </div>
      {row.total > 0 && (
        <div className="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-blue-700 dark:text-blue-400 font-medium">
          Click bar to filter timeline to {row.shortLabel}
        </div>
      )}
    </div>
  );
};

export const VisualWorkHistoryTimeline: React.FC<VisualWorkHistoryTimelineProps> = ({
  summary,
  onOpenCalloutDetail,
}) => {
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>('all');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);

  // Reset filters whenever the inspected asset changes
  const assetId = summary.asset.id;
  React.useEffect(() => {
    setTimelineFilter('all');
    setSelectedMonthKey(null);
  }, [assetId]);

  // Filter events by category (All / Callouts / In-House / PPM)
  const categoryFilteredEvents = useMemo(() => {
    if (timelineFilter === 'all') return summary.timeline;
    return summary.timeline.filter((ev) => ev.source === timelineFilter);
  }, [summary.timeline, timelineFilter]);

  // Build trailing 12-month visual history bars (or anchored to latest event if older)
  const historyChart = useMemo(() => {
    const datedEvents = summary.timeline
      .map((ev) => ({ ev, parsed: parseDateSafe(ev.dateIso) }))
      .filter((x): x is { ev: AuditTimelineEvent; parsed: Date } => x.parsed !== null);

    const now = new Date();
    const anchorDate =
      datedEvents.length > 0 && datedEvents[0].parsed.getTime() > now.getTime()
        ? datedEvents[0].parsed
        : now;

    const slots: MonthlyHistoryBarDatum[] = [];
    const slotMap = new Map<string, MonthlyHistoryBarDatum>();
    const baseYear = anchorDate.getFullYear();
    const baseMonth = anchorDate.getMonth();

    for (let offset = 11; offset >= 0; offset -= 1) {
      const d = new Date(baseYear, baseMonth - offset, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const datum: MonthlyHistoryBarDatum = {
        monthKey: key,
        shortLabel: `${MONTH_SHORT[m]} '${String(y).slice(-2)}`,
        fullLabel: `${MONTH_FULL[m]} ${y}`,
        callout: 0,
        reactive: 0,
        ppm: 0,
        total: 0,
      };
      slots.push(datum);
      slotMap.set(key, datum);
    }

    for (const ev of categoryFilteredEvents) {
      const parsed = parseDateSafe(ev.dateIso);
      if (!parsed) continue;
      const bucket = slotMap.get(getMonthKey(parsed));
      if (!bucket) continue;
      if (ev.source === 'callout') bucket.callout += 1;
      else if (ev.source === 'reactive') bucket.reactive += 1;
      else bucket.ppm += 1;
      bucket.total += 1;
    }

    // Calculate average days between faults (callouts + reactives) for diagnostic context
    const faultDates = datedEvents
      .filter((d) => d.ev.source === 'callout' || d.ev.source === 'reactive')
      .map((d) => d.parsed.getTime())
      .sort((a, b) => b - a);

    let avgDaysBetweenFaults: number | null = null;
    if (faultDates.length >= 2) {
      let totalGapMs = 0;
      for (let i = 0; i < faultDates.length - 1; i += 1) {
        totalGapMs += Math.max(0, faultDates[i] - faultDates[i + 1]);
      }
      avgDaysBetweenFaults = Math.max(
        1,
        Math.round(totalGapMs / (faultDates.length - 1) / (1000 * 60 * 60 * 24))
      );
    }

    const activeMonthsCount = slots.filter((s) => s.total > 0).length;
    const peakSlot = slots.reduce<MonthlyHistoryBarDatum | null>(
      (best, cur) => (cur.total > 0 && (!best || cur.total > best.total) ? cur : best),
      null
    );

    const oldestDate = datedEvents.length > 0 ? datedEvents[datedEvents.length - 1].parsed : null;
    const newestDate = datedEvents.length > 0 ? datedEvents[0].parsed : null;
    const spanLabel =
      oldestDate && newestDate
        ? getMonthKey(oldestDate) === getMonthKey(newestDate)
          ? `${MONTH_SHORT[newestDate.getMonth()]} ${newestDate.getFullYear()}`
          : `${MONTH_SHORT[oldestDate.getMonth()]} ${oldestDate.getFullYear()} – ${MONTH_SHORT[newestDate.getMonth()]} ${newestDate.getFullYear()}`
        : null;

    return {
      slots,
      activeMonthsCount,
      peakSlot,
      avgDaysBetweenFaults,
      spanLabel,
      hasPlottedBars: slots.some((s) => s.total > 0),
    };
  }, [summary.timeline, categoryFilteredEvents]);

  // Apply optional month drill-down filter
  const visibleEvents = useMemo(() => {
    if (!selectedMonthKey) return categoryFilteredEvents;
    return categoryFilteredEvents.filter((ev) => {
      const parsed = parseDateSafe(ev.dateIso);
      return parsed ? getMonthKey(parsed) === selectedMonthKey : false;
    });
  }, [categoryFilteredEvents, selectedMonthKey]);

  // Group events by Month & Year with visual gap indicators
  const groupedTimeline: TimelineMonthGroup[] = useMemo(() => {
    const groups: TimelineMonthGroup[] = [];
    const groupMap = new Map<string, TimelineMonthGroup>();

    for (let i = 0; i < visibleEvents.length; i += 1) {
      const ev = visibleEvents[i];
      const parsed = parseDateSafe(ev.dateIso);
      const monthKey = parsed ? getMonthKey(parsed) : 'undated';
      const monthLabel = parsed ? formatMonthFull(parsed) : 'Earlier / Undated';

      let group = groupMap.get(monthKey);
      if (!group) {
        group = {
          monthKey,
          monthLabel,
          calloutCount: 0,
          reactiveCount: 0,
          ppmCount: 0,
          items: [],
        };
        groupMap.set(monthKey, group);
        groups.push(group);
      }

      if (ev.source === 'callout') group.calloutCount += 1;
      else if (ev.source === 'reactive') group.reactiveCount += 1;
      else group.ppmCount += 1;

      const olderEv = visibleEvents[i + 1];
      const olderParsed = olderEv ? parseDateSafe(olderEv.dateIso) : null;
      const gapToPreviousLabel =
        parsed && olderParsed
          ? formatGapBetweenDates(parsed.getTime(), olderParsed.getTime())
          : null;

      group.items.push({
        event: ev,
        dayLabel: parsed ? formatDayMonth(parsed) : ev.displayDate,
        yearLabel: parsed ? String(parsed.getFullYear()) : '',
        gapToPreviousLabel,
      });
    }

    return groups;
  }, [visibleEvents]);

  const selectedMonthLabel = useMemo(() => {
    if (!selectedMonthKey) return null;
    const match = historyChart.slots.find((s) => s.monthKey === selectedMonthKey);
    return match ? match.fullLabel : selectedMonthKey;
  }, [historyChart.slots, selectedMonthKey]);

  return (
    <div id="audit-visual-work-history" className="space-y-3.5">
      {/* Header + Category Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Chronological Work History ({summary.timeline.length})
          </h4>
          {historyChart.spanLabel && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">{historyChart.spanLabel}</span>
              {historyChart.avgDaysBetweenFaults !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 font-medium">
                    Avg {historyChart.avgDaysBetweenFaults}d between faults
                  </span>
                </>
              )}
              {historyChart.peakSlot && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Peak: {historyChart.peakSlot.shortLabel} ({historyChart.peakSlot.total})
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
          {(
            [
              { id: 'all', label: `All (${summary.timeline.length})` },
              { id: 'callout', label: `Callouts (${summary.calloutCount})` },
              { id: 'reactive', label: `In-House (${summary.reactiveCount})` },
              { id: 'ppm', label: `PPM (${summary.ppmLogCount})` },
            ] as Array<{ id: TimelineFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTimelineFilter(tab.id)}
              className={`px-2 py-1 rounded-md transition cursor-pointer whitespace-nowrap ${
                timelineFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Visual 12-Month Work Activity Chart */}
      {summary.timeline.length > 0 && (
        <div
          id="audit-drawer-monthly-activity-chart"
          className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-white dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="text-slate-900 dark:text-white font-semibold">
                12-Month Activity Pattern
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-red-600 inline-block" />
                Callouts
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" />
                In-House
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-emerald-600 inline-block" />
                PPM
              </span>
            </div>

            {selectedMonthLabel ? (
              <button
                type="button"
                onClick={() => setSelectedMonthKey(null)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Showing {selectedMonthLabel} — Clear</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Click any month bar to focus
              </span>
            )}
          </div>

          {historyChart.hasPlottedBars ? (
            <div className="w-full h-[130px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={historyChart.slots}
                  margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
                  barCategoryGap="24%"
                  style={{ cursor: 'pointer' }}
                  onClick={(state) => {
                    const chartState = state as {
                      activePayload?: Array<{ payload?: MonthlyHistoryBarDatum }>;
                      activeTooltipIndex?: number | string;
                    };
                    const fromPayload = chartState?.activePayload?.[0]?.payload;
                    const idx =
                      typeof chartState?.activeTooltipIndex === 'number'
                        ? chartState.activeTooltipIndex
                        : typeof chartState?.activeTooltipIndex === 'string' &&
                          chartState.activeTooltipIndex !== ''
                        ? Number(chartState.activeTooltipIndex)
                        : -1;
                    const clicked = fromPayload || (idx >= 0 ? historyChart.slots[idx] : undefined);
                    if (clicked && clicked.total > 0) {
                      setSelectedMonthKey((prev) =>
                        prev === clicked.monthKey ? null : clicked.monthKey
                      );
                    }
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(148, 163, 184, 0.2)"
                  />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    axisLine={{ stroke: 'rgba(148, 163, 184, 0.28)' }}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<HistoryBarTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  />
                  <Bar
                    dataKey="ppm"
                    name="PPM"
                    stackId="history"
                    maxBarSize={22}
                    onClick={(barData: unknown) => {
                      const row =
                        (barData as { payload?: MonthlyHistoryBarDatum })?.payload ||
                        (barData as MonthlyHistoryBarDatum);
                      if (row?.monthKey && row.total > 0) {
                        setSelectedMonthKey((prev) =>
                          prev === row.monthKey ? null : row.monthKey
                        );
                      }
                    }}
                  >
                    {historyChart.slots.map((slot) => (
                      <Cell
                        key={`ppm-${slot.monthKey}`}
                        fill="#16A34A"
                        fillOpacity={
                          selectedMonthKey && selectedMonthKey !== slot.monthKey ? 0.28 : 0.85
                        }
                      />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="reactive"
                    name="In-House"
                    stackId="history"
                    maxBarSize={22}
                    onClick={(barData: unknown) => {
                      const row =
                        (barData as { payload?: MonthlyHistoryBarDatum })?.payload ||
                        (barData as MonthlyHistoryBarDatum);
                      if (row?.monthKey && row.total > 0) {
                        setSelectedMonthKey((prev) =>
                          prev === row.monthKey ? null : row.monthKey
                        );
                      }
                    }}
                  >
                    {historyChart.slots.map((slot) => (
                      <Cell
                        key={`reac-${slot.monthKey}`}
                        fill="#D97706"
                        fillOpacity={
                          selectedMonthKey && selectedMonthKey !== slot.monthKey ? 0.28 : 0.92
                        }
                      />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="callout"
                    name="Callouts"
                    stackId="history"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={22}
                    onClick={(barData: unknown) => {
                      const row =
                        (barData as { payload?: MonthlyHistoryBarDatum })?.payload ||
                        (barData as MonthlyHistoryBarDatum);
                      if (row?.monthKey && row.total > 0) {
                        setSelectedMonthKey((prev) =>
                          prev === row.monthKey ? null : row.monthKey
                        );
                      }
                    }}
                  >
                    {historyChart.slots.map((slot) => (
                      <Cell
                        key={`call-${slot.monthKey}`}
                        fill="#DC2626"
                        fillOpacity={
                          selectedMonthKey && selectedMonthKey !== slot.monthKey ? 0.28 : 0.95
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-5 text-center text-[11px] text-slate-500 dark:text-slate-400">
              No {timelineFilter === 'all' ? '' : `${timelineFilter} `}events occurred in the last 12 months. Older history is shown below.
            </div>
          )}
        </div>
      )}

      {/* Visual Connected Chronological Timeline */}
      {groupedTimeline.length === 0 ? (
        <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            No recorded events match this selection
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {selectedMonthLabel
              ? `No ${timelineFilter === 'all' ? 'work' : timelineFilter} records logged during ${selectedMonthLabel}.`
              : 'No recorded events in this category for the selected time window.'}
          </p>
          {(selectedMonthKey || timelineFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedMonthKey(null);
                setTimelineFilter('all');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Show full asset history</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {groupedTimeline.map((group) => (
            <div key={group.monthKey} className="space-y-2.5">
              {/* Month Divider Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
                    {group.monthLabel}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {group.calloutCount > 0 && (
                      <span className="text-red-700 dark:text-rose-400 font-semibold">
                        {group.calloutCount}C
                      </span>
                    )}
                    {group.calloutCount > 0 && (group.reactiveCount > 0 || group.ppmCount > 0) && ' · '}
                    {group.reactiveCount > 0 && (
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        {group.reactiveCount}IH
                      </span>
                    )}
                    {group.reactiveCount > 0 && group.ppmCount > 0 && ' · '}
                    {group.ppmCount > 0 && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {group.ppmCount}P
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              </div>

              {/* Connected Vertical Spine */}
              <ol className="relative space-y-2.5">
                {group.items.map((item, idx) => {
                  const { event: ev, dayLabel, yearLabel, gapToPreviousLabel } = item;
                  const isLastInGroup = idx === group.items.length - 1;

                  const sourceMeta =
                    ev.source === 'callout'
                      ? {
                          label: 'Contractor Callout',
                          icon: <PhoneCall className="w-3.5 h-3.5 text-white" />,
                          nodeClass: 'bg-red-600 dark:bg-rose-600 ring-4 ring-red-50 dark:ring-rose-950/60',
                          textClass: 'text-red-700 dark:text-rose-400',
                          cardClass: ev.isOpenFault
                            ? 'border-red-300 dark:border-rose-800 bg-red-50/40 dark:bg-rose-950/25'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
                        }
                      : ev.source === 'reactive'
                      ? {
                          label: 'In-House Job',
                          icon: <Wrench className="w-3.5 h-3.5 text-white" />,
                          nodeClass: 'bg-amber-500 dark:bg-amber-600 ring-4 ring-amber-50 dark:ring-amber-950/60',
                          textClass: 'text-amber-700 dark:text-amber-400',
                          cardClass: ev.isOpenFault
                            ? 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/25'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
                        }
                      : {
                          label: 'PPM Maintenance',
                          icon: <CalendarRange className="w-3.5 h-3.5 text-white" />,
                          nodeClass: 'bg-emerald-600 dark:bg-emerald-600 ring-4 ring-emerald-50 dark:ring-emerald-950/60',
                          textClass: 'text-emerald-700 dark:text-emerald-400',
                          cardClass: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
                        };

                  return (
                    <li key={ev.id} className="relative flex gap-3">
                      {/* Left Date Column */}
                      <div className="hidden sm:flex flex-col items-end w-16 pt-1.5 shrink-0 text-right font-mono tabular-nums">
                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 leading-none">
                          {dayLabel}
                        </span>
                        {yearLabel && (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                            {yearLabel}
                          </span>
                        )}
                      </div>

                      {/* Vertical Spine & Color-Coded Event Node */}
                      <div className="relative flex flex-col items-center shrink-0">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 z-10 mt-0.5 ${sourceMeta.nodeClass}`}
                          title={sourceMeta.label}
                        >
                          {sourceMeta.icon}
                        </div>
                        {!isLastInGroup && (
                          <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 my-1 min-h-[18px]" />
                        )}
                      </div>

                      {/* Event Card Content */}
                      <div className="flex-1 min-w-0 pb-1">
                        <div
                          className={`rounded-lg border p-3 transition-colors hover:border-slate-300 dark:hover:border-slate-700 ${sourceMeta.cardClass}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className={`font-semibold ${sourceMeta.textClass}`}>
                                {sourceMeta.label}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                                {ev.reference}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                              <span className="text-slate-600 dark:text-slate-400">
                                {ev.severityLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                              <span className="sm:hidden text-slate-500 dark:text-slate-400">
                                {ev.displayDate}
                              </span>
                              {ev.isOpenFault && (
                                <AlertTriangle className="w-3 h-3 text-red-600 dark:text-rose-400 shrink-0" />
                              )}
                              <span
                                className={`font-sans text-[11px] font-semibold ${
                                  ev.isOpenFault
                                    ? 'text-red-700 dark:text-rose-400'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {ev.statusLabel}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs font-semibold text-slate-900 dark:text-white mt-1.5 leading-snug">
                            {ev.title}
                          </p>
                          {ev.summary && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                              {ev.summary}
                            </p>
                          )}

                          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>{ev.performer}</span>
                              {ev.workDurationSeconds && ev.workDurationSeconds > 0 ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                    <Clock className="w-3 h-3" />
                                    {formatDurationCompact(ev.workDurationSeconds)}
                                  </span>
                                </>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-2.5">
                              {gapToPreviousLabel && !isLastInGroup && (
                                <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                                  {gapToPreviousLabel}
                                </span>
                              )}
                              {ev.rawCallout && onOpenCalloutDetail && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCalloutDetail(ev.rawCallout!)}
                                  className="text-blue-700 dark:text-blue-400 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  Inspect Callout
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
