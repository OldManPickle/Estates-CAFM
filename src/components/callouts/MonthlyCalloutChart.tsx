import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  LabelList
} from 'recharts';
import { 
  BarChart3, 
  Calendar, 
  Filter, 
  X, 
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  Clock,
  Layers,
  Sparkles
} from 'lucide-react';
import { CalloutRecord } from '../../types';

interface MonthlyCalloutChartProps {
  callouts: CalloutRecord[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  selectedMonth: number | null; // 0 to 11, or null for all months
  onSelectMonth: (month: number | null) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

interface MonthlyDataPoint {
  monthIndex: number;
  monthName: string;
  shortName: string;
  total: number;
  active: number;
  ongoing: number;
  closed: number;
  emergency: number;
  urgent: number;
  routine: number;
  topTrade: string;
}

// Custom Recharts Tooltip Component
const CustomCalloutTooltip = ({ active, payload, selectedYear, selectedMonth }: any) => {
  if (!active || !payload || !payload.length) return null;

  const data: MonthlyDataPoint = payload[0].payload;
  if (!data) return null;

  const isCurrentMonthSelected = selectedMonth === data.monthIndex;

  return (
    <div className="bg-slate-950/95 dark:bg-slate-900/95 text-white p-3.5 rounded-xl shadow-2xl border border-slate-700/80 backdrop-blur-md min-w-[210px] text-xs pointer-events-none z-50">
      {/* Tooltip Header */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-blue-400" />
          <span className="font-bold text-sm text-white">
            {data.monthName} {selectedYear}
          </span>
        </div>
        <span className="font-mono font-black text-xs px-2 py-0.5 rounded-md bg-blue-600/30 text-blue-300 border border-blue-500/40">
          {data.total} {data.total === 1 ? 'callout' : 'callouts'}
        </span>
      </div>

      {/* Reactive Maintenance Summary Headline */}
      <div className="mb-2 pb-2 border-b border-slate-800/80">
        <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
          Reactive Callouts
        </div>
        <div className="text-base font-black font-mono text-white flex items-center justify-between mt-0.5">
          <span>{data.total} Total Jobs</span>
          {data.topTrade && (
            <span className="text-[11px] font-normal text-slate-300 bg-slate-800/90 px-1.5 py-0.5 rounded">
              Lead: {data.topTrade}
            </span>
          )}
        </div>
      </div>

      {/* Status Breakdown */}
      <div className="space-y-1.5 font-mono text-[11px]">
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block"></span>
            Active Dispatched:
          </span>
          <span className="font-bold text-white">{data.active}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
            Ongoing (Awaiting Parts):
          </span>
          <span className="font-bold text-white">{data.ongoing}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
            Closed &amp; Resolved:
          </span>
          <span className="font-bold text-white">{data.closed}</span>
        </div>
      </div>

      {/* Priority Breakdown (Emergency / Urgent / Routine) */}
      {(data.emergency > 0 || data.urgent > 0) && (
        <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center gap-2 text-[10px] text-slate-400 font-mono">
          {data.emergency > 0 && (
            <span className="text-red-400 font-bold">
              ● {data.emergency} Emergency
            </span>
          )}
          {data.urgent > 0 && (
            <span className="text-amber-400 font-semibold">
              ● {data.urgent} Urgent
            </span>
          )}
        </div>
      )}

      {/* Interactive Action Prompt */}
      <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-blue-300 font-semibold">
        <span>{isCurrentMonthSelected ? 'Click bar to clear filter' : 'Click bar to filter table'}</span>
        <ArrowUpRight className="w-3.5 h-3.5 text-blue-400" />
      </div>
    </div>
  );
};

export const MonthlyCalloutChart: React.FC<MonthlyCalloutChartProps> = ({
  callouts,
  selectedYear,
  onSelectYear,
  selectedMonth,
  onSelectMonth,
}) => {
  // Chart visual display mode: 'status' (stacked status breakdown - default) or 'priority' (stacked priority breakdown)
  const [viewMode, setViewMode] = useState<'status' | 'priority'>('status');

  // Available years in dataset
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    callouts.forEach((c) => {
      const y = new Date(c.calloutDateTime).getFullYear();
      if (!isNaN(y)) years.add(y);
    });
    years.add(2026);
    years.add(2025);
    return Array.from(years).sort((a, b) => b - a);
  }, [callouts]);

  // Filter callouts for selected year
  const yearCallouts = useMemo(() => {
    return callouts.filter((c) => {
      const d = new Date(c.calloutDateTime);
      return d.getFullYear() === selectedYear;
    });
  }, [callouts, selectedYear]);

  // Monthly aggregate trend dataset for Recharts
  const monthlyData: MonthlyDataPoint[] = useMemo(() => {
    const data: MonthlyDataPoint[] = Array.from({ length: 12 }, (_, monthIndex) => ({
      monthIndex,
      monthName: MONTH_NAMES[monthIndex],
      shortName: MONTH_SHORT[monthIndex],
      total: 0,
      active: 0,
      ongoing: 0,
      closed: 0,
      emergency: 0,
      urgent: 0,
      routine: 0,
      topTrade: '',
    }));

    const tradeCounts: Record<number, Record<string, number>> = {};

    yearCallouts.forEach((c) => {
      const d = new Date(c.calloutDateTime);
      const m = d.getMonth();
      if (m >= 0 && m < 12) {
        data[m].total += 1;
        if (c.status === 'active') data[m].active += 1;
        else if (c.status === 'ongoing') data[m].ongoing += 1;
        else if (c.status === 'closed') data[m].closed += 1;

        if (c.priority === 'Emergency') data[m].emergency += 1;
        else if (c.priority === 'Urgent') data[m].urgent += 1;
        else if (c.priority === 'Routine') data[m].routine += 1;

        if (c.tradeCategory) {
          if (!tradeCounts[m]) tradeCounts[m] = {};
          tradeCounts[m][c.tradeCategory] = (tradeCounts[m][c.tradeCategory] || 0) + 1;
        }
      }
    });

    // Determine top trade per month
    data.forEach((d) => {
      const trades = tradeCounts[d.monthIndex];
      if (trades) {
        let topName = '';
        let topCount = 0;
        Object.entries(trades).forEach(([trade, cnt]) => {
          if (cnt > topCount) {
            topName = trade;
            topCount = cnt;
          }
        });
        if (topName) {
          d.topTrade = topName;
        }
      }
    });

    return data;
  }, [yearCallouts]);

  // Year level summary metrics
  const yearStats = useMemo(() => {
    const total = yearCallouts.length;
    const active = yearCallouts.filter((c) => c.status === 'active').length;
    const ongoing = yearCallouts.filter((c) => c.status === 'ongoing').length;
    const closed = yearCallouts.filter((c) => c.status === 'closed').length;

    let peakMonth = monthlyData[0];
    monthlyData.forEach((d) => {
      if (d.total > peakMonth.total) peakMonth = d;
    });

    const averageMonthly = total > 0 ? (total / 12).toFixed(1) : '0';

    return {
      total,
      active,
      ongoing,
      closed,
      peakMonth: peakMonth && peakMonth.total > 0 ? `${peakMonth.shortName} (${peakMonth.total})` : 'None',
      averageMonthly,
      resolutionRate: total > 0 ? Math.round((closed / total) * 100) : 0,
    };
  }, [yearCallouts, monthlyData]);

  // Click handler for bar elements
  const handleBarClick = (entry: any) => {
    if (entry && typeof entry.monthIndex === 'number') {
      const targetMonth = entry.monthIndex;
      onSelectMonth(selectedMonth === targetMonth ? null : targetMonth);
    }
  };

  // Click handler for the general chart background/payload
  const handleChartClick = (e: any) => {
    if (e && e.activePayload && e.activePayload.length > 0) {
      const payload = e.activePayload[0].payload as MonthlyDataPoint;
      if (payload && typeof payload.monthIndex === 'number') {
        onSelectMonth(selectedMonth === payload.monthIndex ? null : payload.monthIndex);
      }
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs transition-all">
      {/* Top Header & Year Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/60 dark:border-blue-800/60 shadow-2xs">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                Monthly Callout Trends ({selectedYear})
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-800">
                Recharts
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Reactive maintenance callouts per month &bull; Click any bar to filter the callouts table
            </p>
          </div>
        </div>

        {/* View Mode Toggle, Year Selector & Active Filter Controls */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Active Month Reset Button */}
          {selectedMonth !== null && (
            <button
              type="button"
              onClick={() => onSelectMonth(null)}
              className="px-2.5 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
              title="Clear month filter to display all months"
            >
              <Filter className="w-3.5 h-3.5 text-blue-500" />
              <span>Showing: {MONTH_NAMES[selectedMonth]} {selectedYear}</span>
              <X className="w-3.5 h-3.5 text-blue-500 hover:text-blue-700" />
            </button>
          )}

          {/* View Mode Selector: Status Breakdown (default) vs Priority Breakdown */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('status')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                viewMode === 'status'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Display stacked breakdown by status (Active, Ongoing, Closed)"
            >
              Status Breakdown
            </button>
            <button
              type="button"
              onClick={() => setViewMode('priority')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                viewMode === 'priority'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Display stacked breakdown by priority (Emergency, Urgent, Routine)"
            >
              Priority Breakdown
            </button>
          </div>

          {/* Year Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <Calendar className="w-3.5 h-3.5 text-slate-400 ml-1.5" />
            {availableYears.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => onSelectYear(year)}
                className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition cursor-pointer ${
                  selectedYear === year
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 mb-4 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-850/60 border border-slate-100 dark:border-slate-800">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Callouts</span>
          <span className="text-lg font-black font-mono text-slate-900 dark:text-white">{yearStats.total}</span>
          <span className="text-[10px] text-slate-500 ml-1">callouts</span>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Monthly Avg</span>
          <span className="text-lg font-black font-mono text-slate-900 dark:text-white">{yearStats.averageMonthly}</span>
          <span className="text-[10px] text-slate-500 ml-1">/ month</span>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-600"></span> Active
          </span>
          <span className="text-lg font-black font-mono text-blue-700 dark:text-blue-300">{yearStats.active}</span>
          <span className="text-[10px] text-slate-500 ml-1">({yearStats.total > 0 ? Math.round((yearStats.active / yearStats.total) * 100) : 0}%)</span>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span> Ongoing
          </span>
          <span className="text-lg font-black font-mono text-amber-700 dark:text-amber-300">{yearStats.ongoing}</span>
          <span className="text-[10px] text-slate-500 ml-1">({yearStats.total > 0 ? Math.round((yearStats.ongoing / yearStats.total) * 100) : 0}%)</span>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span> Closed
          </span>
          <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-300">{yearStats.closed}</span>
          <span className="text-[10px] text-slate-500 ml-1">({yearStats.resolutionRate}%)</span>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Peak Month</span>
          <span className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200">{yearStats.peakMonth}</span>
        </div>
      </div>

      {/* Recharts Interactive Bar Chart Container */}
      <div className="w-full h-64 sm:h-72 relative">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={monthlyData}
            margin={{ top: 22, right: 12, left: -18, bottom: 4 }}
            onClick={handleChartClick}
            className="cursor-pointer select-none"
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
            <XAxis
              dataKey="shortName"
              axisLine={{ stroke: '#94a3b8', strokeWidth: 1 }}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'monospace' }}
            />
            <Tooltip
              content={<CustomCalloutTooltip selectedYear={selectedYear} selectedMonth={selectedMonth} />}
              cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
            />

            {viewMode === 'priority' ? (
              // Mode: Stacked Priority Bars (Routine + Urgent + Emergency)
              <>
                <Bar
                  dataKey="routine"
                  name="Routine Priority"
                  stackId="priorityStack"
                  fill="#3b82f6"
                  radius={[0, 0, 0, 0]}
                  onClick={handleBarClick}
                  cursor="pointer"
                >
                  {monthlyData.map((entry) => {
                    const isSelected = selectedMonth === entry.monthIndex;
                    const isAnySelected = selectedMonth !== null;
                    return (
                      <Cell
                        key={`routine-cell-${entry.monthIndex}`}
                        fill="#3b82f6"
                        fillOpacity={isAnySelected && !isSelected ? 0.35 : 1}
                        stroke={isSelected ? '#2563eb' : 'transparent'}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
                <Bar
                  dataKey="urgent"
                  name="Urgent Priority"
                  stackId="priorityStack"
                  fill="#f59e0b"
                  radius={[0, 0, 0, 0]}
                  onClick={handleBarClick}
                  cursor="pointer"
                >
                  {monthlyData.map((entry) => {
                    const isSelected = selectedMonth === entry.monthIndex;
                    const isAnySelected = selectedMonth !== null;
                    return (
                      <Cell
                        key={`urgent-cell-${entry.monthIndex}`}
                        fill="#f59e0b"
                        fillOpacity={isAnySelected && !isSelected ? 0.35 : 1}
                        stroke={isSelected ? '#d97706' : 'transparent'}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
                <Bar
                  dataKey="emergency"
                  name="Emergency Priority"
                  stackId="priorityStack"
                  fill="#ef4444"
                  radius={[0, 0, 0, 0]}
                  onClick={handleBarClick}
                  cursor="pointer"
                >
                  {monthlyData.map((entry) => {
                    const isSelected = selectedMonth === entry.monthIndex;
                    const isAnySelected = selectedMonth !== null;
                    return (
                      <Cell
                        key={`emergency-cell-${entry.monthIndex}`}
                        fill="#ef4444"
                        fillOpacity={isAnySelected && !isSelected ? 0.35 : 1}
                        stroke={isSelected ? '#b91c1c' : 'transparent'}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                  <LabelList
                    dataKey="total"
                    position="top"
                    formatter={(val: any) => (Number(val) > 0 ? val : '')}
                    className="font-mono text-[11px] font-black fill-slate-700 dark:fill-slate-200"
                  />
                </Bar>
              </>
            ) : (
              // Mode: Stacked Status Bars (Closed + Ongoing + Active) - Default View
              <>
                <Bar
                  dataKey="closed"
                  name="Closed & Resolved"
                  stackId="statusStack"
                  fill="#10b981"
                  radius={[0, 0, 0, 0]}
                  onClick={handleBarClick}
                  cursor="pointer"
                >
                  {monthlyData.map((entry) => {
                    const isSelected = selectedMonth === entry.monthIndex;
                    const isAnySelected = selectedMonth !== null;
                    return (
                      <Cell
                        key={`closed-cell-${entry.monthIndex}`}
                        fill="#10b981"
                        fillOpacity={isAnySelected && !isSelected ? 0.35 : 1}
                        stroke={isSelected ? '#059669' : 'transparent'}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
                <Bar
                  dataKey="ongoing"
                  name="Ongoing (Awaiting Parts)"
                  stackId="statusStack"
                  fill="#f59e0b"
                  radius={[0, 0, 0, 0]}
                  onClick={handleBarClick}
                  cursor="pointer"
                >
                  {monthlyData.map((entry) => {
                    const isSelected = selectedMonth === entry.monthIndex;
                    const isAnySelected = selectedMonth !== null;
                    return (
                      <Cell
                        key={`ongoing-cell-${entry.monthIndex}`}
                        fill="#f59e0b"
                        fillOpacity={isAnySelected && !isSelected ? 0.35 : 1}
                        stroke={isSelected ? '#d97706' : 'transparent'}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                </Bar>
                <Bar
                  dataKey="active"
                  name="Active Dispatched"
                  stackId="statusStack"
                  fill="#2563eb"
                  radius={[0, 0, 0, 0]}
                  onClick={handleBarClick}
                  cursor="pointer"
                >
                  {monthlyData.map((entry) => {
                    const isSelected = selectedMonth === entry.monthIndex;
                    const isAnySelected = selectedMonth !== null;
                    return (
                      <Cell
                        key={`active-cell-${entry.monthIndex}`}
                        fill="#2563eb"
                        fillOpacity={isAnySelected && !isSelected ? 0.35 : 1}
                        stroke={isSelected ? '#1d4ed8' : 'transparent'}
                        strokeWidth={isSelected ? 2 : 0}
                      />
                    );
                  })}
                  <LabelList
                    dataKey="total"
                    position="top"
                    formatter={(val: any) => (Number(val) > 0 ? val : '')}
                    className="font-mono text-[11px] font-black fill-slate-700 dark:fill-slate-200"
                  />
                </Bar>
              </>
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Month Pill Buttons for direct 1-click filtering + legend */}
      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-blue-500" />
            Quick Month Filter:
          </span>
          {selectedMonth !== null && (
            <button
              type="button"
              onClick={() => onSelectMonth(null)}
              className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              Reset to All Months
            </button>
          )}
        </div>

        {/* 12 Clickable Month Buttons */}
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1 sm:gap-1.5">
          {monthlyData.map((d) => {
            const isSelected = selectedMonth === d.monthIndex;
            return (
              <button
                key={d.monthIndex}
                type="button"
                onClick={() => onSelectMonth(isSelected ? null : d.monthIndex)}
                className={`py-1.5 px-1 rounded-xl text-center transition flex flex-col items-center justify-center cursor-pointer border ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-700 shadow-sm ring-2 ring-blue-400/40'
                    : d.total > 0
                    ? 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300'
                    : 'bg-slate-50/40 dark:bg-slate-800/30 text-slate-400 dark:text-slate-500 border-dashed border-slate-200 dark:border-slate-800'
                }`}
                title={`Filter callout table to ${d.monthName} ${selectedYear} (${d.total} callouts)`}
              >
                <span className="text-[11px] font-bold block leading-none">{d.shortName}</span>
                <span
                  className={`text-[9px] font-mono mt-0.5 font-bold ${
                    isSelected
                      ? 'text-blue-100'
                      : d.total > 0
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400'
                  }`}
                >
                  {d.total}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend & Instructions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
        {viewMode === 'priority' ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-red-500 inline-block shadow-2xs"></span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                Emergency Priority
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block shadow-2xs"></span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                Urgent Priority
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-500 inline-block shadow-2xs"></span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                Routine Priority
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block shadow-2xs"></span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                Active Dispatched
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block shadow-2xs"></span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                Ongoing (Awaiting Parts)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-600 inline-block shadow-2xs"></span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                Closed &amp; Resolved
              </span>
            </div>
          </div>
        )}

        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          {selectedMonth !== null ? (
            <span className="text-blue-600 dark:text-blue-400 font-bold">
              Callout Log table below is currently filtered to {MONTH_NAMES[selectedMonth]} {selectedYear}
            </span>
          ) : (
            <span className="italic">
              Click any bar or month button to filter the Callout Log table to that specific month
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
