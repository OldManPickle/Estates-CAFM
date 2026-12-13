import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface MonthlyWorkloadDatum {
  id: string;
  month: string;
  fullLabel: string;
  overdue: number;
  statutory: number;
  mandatory: number;
  discretionary: number;
  totalTasks: number;
  hours: number;
}

export interface DistributionSlice {
  key: string;
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface SystemDistributionDatum {
  system: string;
  shortLabel: string;
  total: number;
  overdue: number;
}

interface ComplianceRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
}

export const ComplianceRing: React.FC<ComplianceRingProps> = ({
  percent,
  size = 64,
  strokeWidth = 6,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 95
      ? '#16A34A'
      : clamped >= 85
      ? '#D97706'
      : '#DC2626';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 250ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span className="absolute text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
        {Math.round(clamped)}%
      </span>
    </div>
  );
};

interface TwelveMonthPpmChartProps {
  data: MonthlyWorkloadDatum[];
  onSelectMonth?: () => void;
}

export const TwelveMonthPpmChart: React.FC<TwelveMonthPpmChartProps> = ({
  data,
  onSelectMonth,
}) => {
  const hasAnyTasks = data.some((d) => d.totalTasks > 0);

  if (!hasAnyTasks) {
    return (
      <div className="h-[250px] flex flex-col items-center justify-center text-center px-4">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          No planned maintenance visits scheduled yet
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
          Assign PPM frequencies and due dates to assets to populate the rolling 12-month workload forecast.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
          barCategoryGap="24%"
          onClick={() => {
            if (onSelectMonth) onSelectMonth();
          }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="rgba(148, 163, 184, 0.25)"
          />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: '#64748B' }}
          />
          <Tooltip
            cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const datum = payload[0]?.payload as MonthlyWorkloadDatum | undefined;
              if (!datum) return null;
              return (
                <div className="rounded-lg bg-slate-900 text-white border border-slate-700 px-3.5 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[175px]">
                  <div className="font-bold text-slate-100 border-b border-slate-700 pb-1 flex items-center justify-between gap-3">
                    <span>{datum.fullLabel}</span>
                    <span className="font-mono tabular-nums text-orange-300">
                      {datum.totalTasks} tasks
                    </span>
                  </div>
                  <div className="space-y-1 font-mono tabular-nums text-[11px]">
                    {datum.overdue > 0 && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5 text-rose-300">
                          <span className="w-2 h-2 rounded-xs bg-rose-600 inline-block" />
                          Overdue
                        </span>
                        <span>{datum.overdue}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-orange-200">
                        <span className="w-2 h-2 rounded-xs bg-[#EA580C] inline-block" />
                        Statutory
                      </span>
                      <span>{datum.statutory}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-sky-200">
                        <span className="w-2 h-2 rounded-xs bg-sky-600 inline-block" />
                        Mandatory
                      </span>
                      <span>{datum.mandatory}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-slate-300">
                        <span className="w-2 h-2 rounded-xs bg-slate-400 inline-block" />
                        Discretionary
                      </span>
                      <span>{datum.discretionary}</span>
                    </div>
                  </div>
                  {datum.hours > 0 && (
                    <div className="pt-1 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                      <span>Est. labour</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {datum.hours.toFixed(0)} hrs
                      </span>
                    </div>
                  )}
                </div>
              );
            }}
          />
          <Bar
            dataKey="overdue"
            stackId="ppm"
            fill="#DC2626"
            radius={[0, 0, 0, 0]}
            className="cursor-pointer"
          />
          <Bar
            dataKey="statutory"
            stackId="ppm"
            fill="#EA580C"
            radius={[0, 0, 0, 0]}
            className="cursor-pointer"
          />
          <Bar
            dataKey="mandatory"
            stackId="ppm"
            fill="#0284C7"
            radius={[0, 0, 0, 0]}
            className="cursor-pointer"
          />
          <Bar
            dataKey="discretionary"
            stackId="ppm"
            fill="#94A3B8"
            radius={[4, 4, 0, 0]}
            className="cursor-pointer"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

interface RiskBreakdownDonutProps {
  slices: DistributionSlice[];
  totalCount: number;
  centerLabel: string;
  onSelectSlice?: (key: string) => void;
}

export const RiskBreakdownDonut: React.FC<RiskBreakdownDonutProps> = ({
  slices,
  totalCount,
  centerLabel,
  onSelectSlice,
}) => {
  const nonZeroSlices = slices.filter((s) => s.count > 0);

  if (totalCount === 0 || nonZeroSlices.length === 0) {
    return (
      <div className="h-[190px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
        No asset records in this scope.
      </div>
    );
  }

  return (
    <div className="relative h-[190px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={nonZeroSlices}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={80}
            paddingAngle={2}
            stroke="none"
            onClick={(_entry, index) => {
              const target = nonZeroSlices[index];
              if (onSelectSlice && target) {
                onSelectSlice(target.key);
              }
            }}
          >
            {nonZeroSlices.map((slice) => (
              <Cell
                key={slice.key}
                fill={slice.color}
                className={onSelectSlice ? 'cursor-pointer' : undefined}
              />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const slice = payload[0]?.payload as DistributionSlice | undefined;
              if (!slice) return null;
              return (
                <div className="rounded-lg bg-slate-900 text-white border border-slate-700 px-3 py-2 shadow-lg text-xs">
                  <div className="font-bold flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span>{slice.label}</span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-300 mt-0.5">
                    {slice.count} assets ({slice.percent}%)
                  </div>
                </div>
              );
            }}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
          {totalCount}
        </span>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
          {centerLabel}
        </span>
      </div>
    </div>
  );
};

interface TopSystemsBarChartProps {
  data: SystemDistributionDatum[];
  onSelectSystem?: (system: string) => void;
}

export const TopSystemsBarChart: React.FC<TopSystemsBarChartProps> = ({
  data,
  onSelectSystem,
}) => {
  if (data.length === 0) {
    return (
      <div className="h-[240px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
        No plant systems recorded yet.
      </div>
    );
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
          barCategoryGap="24%"
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="rgba(148, 163, 184, 0.22)"
          />
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: '#64748B' }}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            width={132}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
          />
          <Tooltip
            cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const item = payload[0]?.payload as SystemDistributionDatum | undefined;
              if (!item) return null;
              return (
                <div className="rounded-lg bg-slate-900 text-white border border-slate-700 px-3 py-2 shadow-lg text-xs space-y-0.5">
                  <div className="font-bold text-slate-100">{item.system}</div>
                  <div className="font-mono tabular-nums text-slate-300">
                    {item.total} total assets
                    {item.overdue > 0 ? ` · ${item.overdue} overdue` : ' · All on schedule'}
                  </div>
                </div>
              );
            }}
          />
          <Bar
            dataKey="total"
            fill="#1E293B"
            radius={[0, 5, 5, 0]}
            className={onSelectSystem ? 'cursor-pointer' : undefined}
            onClick={(_entry, index) => {
              const target = data[index];
              if (onSelectSystem && target) {
                onSelectSystem(target.system);
              }
            }}
          >
            {data.map((item) => (
              <Cell
                key={item.system}
                fill={item.overdue > 0 ? '#EA580C' : '#0F172A'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
