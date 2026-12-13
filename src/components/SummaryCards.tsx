import React, { useState, useMemo, useEffect } from 'react';
import { SummaryStats, AssetItem, BSRIARisk } from '../types';
import { 
  Layers, 
  AlertTriangle, 
  ShieldAlert, 
  CalendarClock, 
  CheckCircle2, 
  Clock,
  Activity,
  Building2,
  Filter,
  RotateCcw,
  ShieldCheck,
  Flame,
  LayoutGrid,
  BarChart3,
  Info,
  ChevronDown,
  TableProperties
} from 'lucide-react';
import { MaintenanceCompletionChart } from './MaintenanceCompletionChart';
import { PpmHistoricalTrendCard } from './PpmHistoricalTrendCard';

interface SummaryCardsProps {
  stats: SummaryStats;
  currentSFGFilter: string;
  onFilterSFG: (tier: string) => void;
  currentGroupFilter: string;
  onFilterGroup: (group: 'all' | 'physical_only' | 'parents_only') => void;
  currentDueFilter: string;
  onFilterDue: (due: 'all' | 'overdue' | 'due_30_days' | 'scheduled' | 'unscheduled') => void;
  assets?: AssetItem[];
  buildings?: string[];
  currentBuildingFilter?: string;
  currentBSRIAFilter?: string;
  onFilterBuilding?: (building: string) => void;
  onFilterBSRIA?: (risk: string) => void;
  onFilterBuildingAndRisk?: (building: string, risk: string) => void;
  activeView?: string;
  onNavigateToRegister?: () => void;
}

type SummaryViewTab = 'cards' | 'health_heatmap' | 'combined';

export const SummaryCards: React.FC<SummaryCardsProps> = React.memo(({
  stats,
  currentSFGFilter,
  onFilterSFG,
  currentGroupFilter,
  onFilterGroup,
  currentDueFilter,
  onFilterDue,
  assets = [],
  buildings = [],
  currentBuildingFilter = '',
  currentBSRIAFilter = '',
  onFilterBuilding,
  onFilterBSRIA,
  onFilterBuildingAndRisk,
  activeView,
  onNavigateToRegister,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [viewTab, setViewTab] = useState<SummaryViewTab>(() => {
    try {
      const saved = localStorage.getItem('jam_college_risk_view_tab');
      if (saved === 'cards' || saved === 'health_heatmap' || saved === 'combined') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'combined';
  });
  const [includeVirtualParents, setIncludeVirtualParents] = useState<boolean>(false);

  const handleSelectViewTab = (tab: SummaryViewTab) => {
    setViewTab(tab);
    try {
      localStorage.setItem('jam_college_risk_view_tab', tab);
    } catch {
      // ignore
    }
  };

  // Derive unique buildings list from passed buildings or assets
  const buildingList = useMemo(() => {
    if (buildings && buildings.length > 0) return buildings;
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a.building) set.add(a.building);
    });
    return Array.from(set).sort();
  }, [buildings, assets]);

  // BSRIA Risk Tiers order
  const RISK_TIERS: { tier: BSRIARisk; label: string; scoreText: string; color: string; bgLight: string }[] = [
    { tier: 'Critical', label: 'Critical', scoreText: 'Score 5', color: 'text-red-700 dark:text-red-400', bgLight: 'bg-red-50 dark:bg-red-950/40' },
    { tier: 'High', label: 'High', scoreText: 'Score 4', color: 'text-orange-700 dark:text-orange-400', bgLight: 'bg-orange-50 dark:bg-orange-950/40' },
    { tier: 'Medium', label: 'Medium', scoreText: 'Score 3', color: 'text-amber-700 dark:text-amber-400', bgLight: 'bg-amber-50 dark:bg-amber-950/40' },
    { tier: 'Low', label: 'Low', scoreText: 'Score 1–2', color: 'text-emerald-700 dark:text-emerald-400', bgLight: 'bg-emerald-50 dark:bg-emerald-950/40' },
  ];

  // Process data for the Heatmap Matrix
  const heatmapData = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const filteredSource = includeVirtualParents ? assets : assets.filter((a) => !a.isVirtualParent);

    // Matrix: Building -> Risk Tier -> { count, quantity, overdueCount }
    const matrix: Record<string, Record<BSRIARisk, { count: number; quantity: number; overdueCount: number }>> = {};
    const rowTotals: Record<string, { count: number; quantity: number; overdueCount: number }> = {};
    const colTotals: Record<BSRIARisk, { count: number; quantity: number; overdueCount: number }> = {
      Critical: { count: 0, quantity: 0, overdueCount: 0 },
      High: { count: 0, quantity: 0, overdueCount: 0 },
      Medium: { count: 0, quantity: 0, overdueCount: 0 },
      Low: { count: 0, quantity: 0, overdueCount: 0 },
    };

    let grandTotalCount = 0;
    let grandTotalOverdue = 0;
    let maxCellCount = 1;

    // Initialize all buildings
    buildingList.forEach((b) => {
      matrix[b] = {
        Critical: { count: 0, quantity: 0, overdueCount: 0 },
        High: { count: 0, quantity: 0, overdueCount: 0 },
        Medium: { count: 0, quantity: 0, overdueCount: 0 },
        Low: { count: 0, quantity: 0, overdueCount: 0 },
      };
      rowTotals[b] = { count: 0, quantity: 0, overdueCount: 0 };
    });

    // Populate counts
    filteredSource.forEach((asset) => {
      const b = asset.building || 'Unassigned';
      if (!matrix[b]) {
        matrix[b] = {
          Critical: { count: 0, quantity: 0, overdueCount: 0 },
          High: { count: 0, quantity: 0, overdueCount: 0 },
          Medium: { count: 0, quantity: 0, overdueCount: 0 },
          Low: { count: 0, quantity: 0, overdueCount: 0 },
        };
        rowTotals[b] = { count: 0, quantity: 0, overdueCount: 0 };
      }

      const risk: BSRIARisk = asset.bsriaRisk || 'Medium';
      const isOverdue = Boolean(asset.nextDueDate && asset.nextDueDate < today);
      const qty = asset.assetQuantity || 1;

      if (matrix[b][risk]) {
        matrix[b][risk].count += 1;
        matrix[b][risk].quantity += qty;
        if (isOverdue) matrix[b][risk].overdueCount += 1;

        if (matrix[b][risk].count > maxCellCount) {
          maxCellCount = matrix[b][risk].count;
        }
      }

      rowTotals[b].count += 1;
      rowTotals[b].quantity += qty;
      if (isOverdue) rowTotals[b].overdueCount += 1;

      if (colTotals[risk]) {
        colTotals[risk].count += 1;
        colTotals[risk].quantity += qty;
        if (isOverdue) colTotals[risk].overdueCount += 1;
      }

      grandTotalCount += 1;
      if (isOverdue) grandTotalOverdue += 1;
    });

    return {
      matrix,
      rowTotals,
      colTotals,
      grandTotalCount,
      grandTotalOverdue,
      maxCellCount,
      activeBuildings: Object.keys(matrix).sort(),
    };
  }, [assets, buildingList, includeVirtualParents]);

  // Determine heatmap cell background styling
  const getCellStyling = (count: number, risk: BSRIARisk, isSelected: boolean) => {
    if (isSelected) {
      return 'bg-blue-700 text-white ring-2 ring-blue-700 ring-offset-2 dark:ring-offset-slate-900 font-black shadow-md scale-[1.03] z-10';
    }

    if (count === 0) {
      return 'bg-slate-50/70 dark:bg-slate-800/40 text-slate-300 dark:text-slate-600 border-slate-100 dark:border-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 cursor-pointer';
    }

    // Color intensities
    switch (risk) {
      case 'Critical':
        if (count >= 5) return 'bg-red-200 dark:bg-red-900/60 text-red-950 dark:text-red-100 border-red-300 dark:border-red-800 font-black hover:bg-red-300 dark:hover:bg-red-900/80';
        if (count >= 2) return 'bg-red-100 dark:bg-red-950/60 text-red-900 dark:text-red-200 border-red-200 dark:border-red-800/60 font-bold hover:bg-red-200 dark:hover:bg-red-900/40';
        return 'bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border-red-100 dark:border-red-900/40 font-semibold hover:bg-red-100 dark:hover:bg-red-950/50';

      case 'High':
        if (count >= 5) return 'bg-orange-200 dark:bg-orange-900/60 text-orange-950 dark:text-orange-100 border-orange-300 dark:border-orange-800 font-black hover:bg-orange-300 dark:hover:bg-orange-900/80';
        if (count >= 2) return 'bg-orange-100 dark:bg-orange-950/60 text-orange-900 dark:text-orange-200 border-orange-200 dark:border-orange-800/60 font-bold hover:bg-orange-200 dark:hover:bg-orange-900/40';
        return 'bg-orange-50 dark:bg-orange-950/30 text-orange-800 dark:text-orange-300 border-orange-100 dark:border-orange-900/40 font-semibold hover:bg-orange-100 dark:hover:bg-orange-950/50';

      case 'Medium':
        if (count >= 6) return 'bg-amber-200 dark:bg-amber-900/60 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-800 font-black hover:bg-amber-300 dark:hover:bg-amber-900/80';
        if (count >= 3) return 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/60 font-bold hover:bg-amber-200 dark:hover:bg-amber-900/40';
        return 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-100 dark:border-amber-900/40 font-semibold hover:bg-amber-100 dark:hover:bg-amber-950/50';

      case 'Low':
        if (count >= 6) return 'bg-emerald-200 dark:bg-emerald-900/60 text-emerald-950 dark:text-emerald-100 border-emerald-300 dark:border-emerald-800 font-black hover:bg-emerald-300 dark:hover:bg-emerald-900/80';
        if (count >= 3) return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/60 font-bold hover:bg-emerald-200 dark:hover:bg-emerald-900/40';
        return 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-900/40 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/50';
    }
  };

  const handleCellClick = (building: string, risk: BSRIARisk) => {
    if (!onFilterBuildingAndRisk) return;
    const targetVal = building.toUpperCase() === 'UNASSIGNED' ? 'UNASSIGNED' : building;
    const matchesBuilding = currentBuildingFilter === targetVal || (targetVal === 'UNASSIGNED' && currentBuildingFilter.toUpperCase() === 'UNASSIGNED');
    if (matchesBuilding && currentBSRIAFilter === risk) {
      onFilterBuildingAndRisk('', '');
    } else {
      onFilterBuildingAndRisk(targetVal, risk);
    }
  };

  const handleBuildingRowClick = (building: string) => {
    if (!onFilterBuilding) return;
    const targetVal = building.toUpperCase() === 'UNASSIGNED' ? 'UNASSIGNED' : building;
    if (currentBuildingFilter === targetVal || (targetVal === 'UNASSIGNED' && currentBuildingFilter.toUpperCase() === 'UNASSIGNED')) {
      onFilterBuilding('');
    } else {
      onFilterBuilding(targetVal);
    }
  };

  const handleRiskHeaderClick = (risk: BSRIARisk) => {
    if (!onFilterBSRIA) return;
    if (currentBSRIAFilter === risk) {
      onFilterBSRIA('');
    } else {
      onFilterBSRIA(risk);
    }
  };

  const isAnyFilterActive = Boolean(
    currentSFGFilter || 
    currentGroupFilter !== 'physical_only' || 
    currentDueFilter !== 'all' ||
    currentBuildingFilter ||
    currentBSRIAFilter
  );

  if (isCollapsed) {
    return (
      <div className="mb-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 px-4 py-3 shadow-2xs transition-all hover:border-slate-300 dark:hover:border-slate-700">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            
            {/* Header Identity & Inline KPI Stats */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="p-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white shadow-2xs border border-transparent dark:border-slate-700">
                <Activity className="w-4 h-4 text-cyan-400" />
              </div>

              <div className="flex items-baseline gap-2">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  Estate Compliance &amp; Risk Intelligence
                </h2>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase hidden md:inline">
                  • SFG20 &amp; BSRIA KPI Analytics
                </span>
              </div>

              {/* At-a-glance KPI Indicators */}
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">Total:</span>
                  <span>{stats.totalPhysicalAssets} Physical</span>
                </span>

                <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/60 tabular-nums">
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">Statutory:</span>
                  <span>{stats.statutoryAssets}</span>
                </span>

                {stats.overduePPM > 0 ? (
                  <span className="ppm-overdue-pulse inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-100 dark:bg-red-950/70 text-red-900 dark:text-red-200 border border-red-300 dark:border-red-800 font-black tabular-nums">
                    <AlertTriangle className="w-3 h-3 text-red-700 dark:text-red-400 ppm-overdue-icon-pulse" />
                    <span>{stats.overduePPM} Overdue</span>
                  </span>
                ) : (
                  <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900/60 tabular-nums">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>0 Overdue</span>
                  </span>
                )}

                <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-900/60 tabular-nums">
                  <span className="text-blue-600 dark:text-blue-400 font-semibold">Compliance:</span>
                  <span>{stats.complianceRate}%</span>
                </span>

                {isAnyFilterActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 uppercase animate-fadeIn">
                    <Filter className="w-2.5 h-2.5" /> Filter Active
                  </span>
                )}
              </div>
            </div>

            {/* Uncollapse & Navigation Buttons */}
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              {onNavigateToRegister && (
                <button
                  type="button"
                  id="btn-collapsed-intelligence-to-register"
                  onClick={onNavigateToRegister}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-900 dark:text-blue-300 hover:text-blue-950 dark:hover:text-blue-200 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 transition shadow-2xs cursor-pointer"
                  title="Open full Asset Register data table"
                >
                  <TableProperties className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                  <span>Open Register Table</span>
                </button>
              )}

              <button
                type="button"
                id="uncollapse-compliance-intelligence-btn"
                onClick={() => setIsCollapsed(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-blue-900 dark:text-blue-300 hover:text-blue-950 dark:hover:text-blue-200 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 transition shadow-2xs cursor-pointer"
                title="Uncollapse Estate Compliance & Risk Intelligence section"
              >
                <ChevronDown className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>Uncollapse</span>
              </button>
            </div>

          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6">
      
      {/* Component Header & Segmented View Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded bg-slate-900 dark:bg-slate-800 text-white border border-transparent dark:border-slate-700">
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Estate Compliance &amp; Risk Intelligence
            </h2>
          </div>
          {isAnyFilterActive && (
            <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 uppercase animate-fadeIn">
              <Filter className="w-2.5 h-2.5" /> Filter Active
            </span>
          )}
        </div>

        {/* View Switcher Tabs & Collapse Button */}
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800/80 p-1 rounded-lg border border-transparent dark:border-slate-700">
            <button
              type="button"
              id="tab-kpi-cards"
              onClick={() => handleSelectViewTab('cards')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                viewTab === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>KPI Overview</span>
            </button>

            <button
              type="button"
              id="tab-compliance-heatmap"
              onClick={() => handleSelectViewTab('health_heatmap')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                viewTab === 'health_heatmap'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
              <span>Compliance Health</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-red-100 dark:bg-red-950/80 text-red-800 dark:text-red-300">
                {heatmapData.colTotals.Critical.count + heatmapData.colTotals.High.count}
              </span>
            </button>

            <button
              type="button"
              id="tab-combined-view"
              onClick={() => handleSelectViewTab('combined')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer ${
                viewTab === 'combined'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
              }`}
              title="Show KPI Cards and Heatmap together"
            >
              <span>Combined</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. PRIMARY KPI METRIC CARDS (Visible in 'cards' or 'combined' tab) */}
      {(viewTab === 'cards' || viewTab === 'combined') && (
        <div key={`kpi-grid-${viewTab}`} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-4">
          
          {/* Total Assets & Segregated Physical vs Parent */}
          <div 
            id="card-total-assets"
            onClick={() => onFilterGroup(currentGroupFilter === 'physical_only' ? 'all' : 'physical_only')}
            className={`animate-card-enter stagger-card-0 cafm-card-lift bg-white dark:bg-slate-900 p-4 sm:p-5 border rounded-xl shadow-2xs cursor-pointer select-none relative overflow-hidden flex flex-col justify-between group ${
              currentGroupFilter === 'physical_only' 
                ? 'ring-2 ring-blue-600 bg-blue-50/30 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700' 
                : 'border-slate-200/90 dark:border-slate-800 hover:border-blue-300/80 dark:hover:border-blue-700/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Total Assets
                </span>
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 transition-transform duration-200 group-hover:scale-105">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                  {stats.totalPhysicalAssets}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Physical Plant
                </span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 text-[11px] tabular-nums">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500"></span>
                {stats.totalParentCategories} Parent Units
              </span>
              <span className="text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800 px-2 py-0.5 rounded-md tabular-nums">
                {stats.totalQuantity} Units
              </span>
            </div>
          </div>

          {/* SFG20 Statutory Assets (Red) */}
          <div 
            id="card-statutory-assets"
            onClick={() => onFilterSFG(currentSFGFilter === 'Statutory' ? '' : 'Statutory')}
            className={`animate-card-enter stagger-card-1 cafm-card-lift bg-white dark:bg-slate-900 p-4 sm:p-5 border rounded-xl shadow-2xs cursor-pointer select-none relative overflow-hidden flex flex-col justify-between group ${
              currentSFGFilter === 'Statutory' 
                ? 'ring-2 ring-red-600 bg-red-50/30 dark:bg-red-950/40 border-red-300 dark:border-red-700' 
                : 'border-slate-200/90 dark:border-slate-800 hover:border-red-300/80 dark:hover:border-red-800/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Statutory Compliance
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-900/60 transition-transform duration-200 group-hover:scale-105">
                  <ShieldAlert className="w-4 h-4" />
                </div>
              </div>
              
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-red-600 dark:text-red-400 tracking-tight tabular-nums">
                  {stats.statutoryAssets}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Critical
                </span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">Fire, Lifts, Gas, Water</span>
              <span className="font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/60 border border-red-200/80 dark:border-red-800 px-2 py-0.5 rounded-md text-[11px] tabular-nums">
                {stats.totalPhysicalAssets > 0 ? Math.round((stats.statutoryAssets / stats.totalPhysicalAssets) * 100) : 0}% Ratio
              </span>
            </div>
          </div>

          {/* SFG20 Mandatory Assets (Orange) */}
          <div 
            id="card-mandatory-assets"
            onClick={() => onFilterSFG(currentSFGFilter === 'Mandatory' ? '' : 'Mandatory')}
            className={`animate-card-enter stagger-card-2 cafm-card-lift bg-white dark:bg-slate-900 p-4 sm:p-5 border rounded-xl shadow-2xs cursor-pointer select-none relative overflow-hidden flex flex-col justify-between group ${
              currentSFGFilter === 'Mandatory' 
                ? 'ring-2 ring-amber-600 bg-amber-50/30 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700' 
                : 'border-slate-200/90 dark:border-slate-800 hover:border-amber-300/80 dark:hover:border-amber-800/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Mandatory PPMs
                </span>
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-900/60 transition-transform duration-200 group-hover:scale-105">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400 tracking-tight tabular-nums">
                  {stats.mandatoryAssets}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Operational
                </span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">HVAC, Pumps, Security</span>
              <span className="font-bold text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800 px-2 py-0.5 rounded-md text-[11px] tabular-nums">
                {stats.discretionaryAssets} Discretionary
              </span>
            </div>
          </div>

          {/* Active PPMs & Overdue Attention (Blue-400) */}
          <div 
            id="card-ppm-status"
            onClick={() => onFilterDue(currentDueFilter === 'overdue' ? 'all' : 'overdue')}
            className={`animate-card-enter stagger-card-3 cafm-card-lift bg-white dark:bg-slate-900 p-4 sm:p-5 border rounded-xl shadow-2xs cursor-pointer select-none relative overflow-hidden flex flex-col justify-between group ${
              currentDueFilter === 'overdue' 
                ? 'ring-2 ring-red-600 bg-red-50/30 dark:bg-red-950/40 border-red-300 dark:border-red-700' 
                : 'border-slate-200/90 dark:border-slate-800 hover:border-sky-300/80 dark:hover:border-sky-800/70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Discretionary &amp; Active
                </span>
                <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 border border-sky-100 dark:border-sky-900/60 transition-transform duration-200 group-hover:scale-105">
                  <CalendarClock className="w-4 h-4" />
                </div>
              </div>
              
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                  {stats.activePPMs}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Active
                </span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
              <div>
                {stats.overduePPMs > 0 ? (
                  <span className="ppm-overdue-pulse font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 px-2 py-0.5 rounded-md text-[11px] flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-red-600 dark:text-red-400 ppm-overdue-icon-pulse" /> {stats.overduePPMs} Overdue
                  </span>
                ) : (
                  <span className="compliance-status-badge text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1 text-[11px]">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> 100% On Track
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFilterDue(currentDueFilter === 'due_30_days' ? 'all' : 'due_30_days');
                }}
                className={`${stats.dueSoonPPMs > 0 ? 'ppm-due-soon-pulse' : 'compliance-status-badge'} text-amber-950 dark:text-amber-200 font-bold bg-amber-100 dark:bg-amber-950/80 hover:bg-amber-200 dark:hover:bg-amber-900/80 border border-amber-300 dark:border-amber-800 px-2 py-0.5 rounded-md text-[11px] flex items-center gap-1 cursor-pointer tabular-nums`}
                title="Filter by PPMs due in ≤30 days"
              >
                <Clock className="w-3 h-3 text-amber-800 dark:text-amber-400" />
                <span>{stats.dueSoonPPMs} Due &le;30d</span>
              </button>
            </div>
          </div>

        </div>
      )}

      {/* 1B. VISUAL KPI COMPLETION RATE BREAKDOWN CHART (Visible in 'cards' or 'combined' tab) */}
      {(viewTab === 'cards' || viewTab === 'combined') && (
        <MaintenanceCompletionChart
          assets={assets}
          onFilterDue={onFilterDue}
          onFilterSFG={onFilterSFG}
          onFilterBuilding={onFilterBuilding}
          currentDueFilter={currentDueFilter}
          currentSFGFilter={currentSFGFilter}
          currentBuildingFilter={currentBuildingFilter}
        />
      )}

      {/* 1C. HISTORICAL PPM COMPLETION RATE TREND CARD (Current Month vs Previous Quarters) */}
      {(viewTab === 'cards' || viewTab === 'combined') && (
        <PpmHistoricalTrendCard
          assets={assets}
          onFilterDue={onFilterDue}
          onFilterSFG={onFilterSFG}
        />
      )}

      {/* 2. COMPLIANCE HEALTH HEATMAP VIEW (Visible in 'health_heatmap' or 'combined' tab) */}
      {(viewTab === 'health_heatmap' || viewTab === 'combined') && (
        <div id="compliance-health-heatmap-container" className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs p-4 sm:p-5 mb-4 animate-fadeIn">
          
          {/* Heatmap Top Bar & Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex p-1 rounded bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-400 border border-transparent dark:border-red-900/60">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  BSRIA Risk &amp; Building Compliance Distribution Grid
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Matrix cross-referencing asset quantities against BSRIA risk levels. Click any cell, building row, or risk header to filter the register.
              </p>
            </div>

            {/* Grid Controls */}
            <div className="flex items-center flex-wrap gap-2 self-start md:self-auto text-xs font-bold">
              <label className="flex items-center gap-1.5 cursor-pointer bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-transparent dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={includeVirtualParents}
                  onChange={(e) => setIncludeVirtualParents(e.target.checked)}
                  className="w-3.5 h-3.5 accent-blue-700 rounded cursor-pointer"
                />
                <span className="text-[11px] uppercase">Include Parents</span>
              </label>

              {(currentBuildingFilter || currentBSRIAFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    if (onFilterBuildingAndRisk) onFilterBuildingAndRisk('', '');
                    else {
                      if (onFilterBuilding) onFilterBuilding('');
                      if (onFilterBSRIA) onFilterBSRIA('');
                    }
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-[11px] uppercase font-black transition-colors cursor-pointer border border-transparent dark:border-slate-600"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Grid Filter</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Filter Notification Bar */}
          {(currentBuildingFilter || currentBSRIAFilter) && (
            <div className="mb-3 px-3 py-2 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 rounded-lg flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-blue-900 dark:text-blue-300 font-bold">
                <Filter className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>
                  Filtering by: 
                  {currentBuildingFilter && (
                    <span className="ml-1 px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 rounded font-black text-slate-900 dark:text-slate-100">
                      {currentBuildingFilter.toUpperCase() === 'UNASSIGNED' ? 'UNASSIGNED ASSETS' : currentBuildingFilter}
                    </span>
                  )}
                  {currentBuildingFilter && currentBSRIAFilter && <span className="mx-1 text-slate-400">·</span>}
                  {currentBSRIAFilter && <span className="ml-1 px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 rounded font-black text-slate-900 dark:text-slate-100">{currentBSRIAFilter} Risk</span>}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onFilterBuildingAndRisk) onFilterBuildingAndRisk('', '');
                  else {
                    if (onFilterBuilding) onFilterBuilding('');
                    if (onFilterBSRIA) onFilterBSRIA('');
                  }
                }}
                className="text-[11px] text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-black underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          {/* THE COLOR-CODED HEATMAP GRID */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden text-xs">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b-2 border-slate-200 dark:border-slate-700">
                  <th className="py-2.5 px-3 font-black uppercase tracking-wider text-[11px] border-r border-slate-200 dark:border-slate-700 w-1/4">
                    Building / Estate Zone
                  </th>
                  {RISK_TIERS.map((tierObj) => {
                    const isSelectedRisk = currentBSRIAFilter === tierObj.tier;
                    return (
                      <th 
                        key={tierObj.tier} 
                        onClick={() => handleRiskHeaderClick(tierObj.tier)}
                        className={`py-2.5 px-3 text-center font-black uppercase tracking-wider text-[11px] border-r border-slate-200 dark:border-slate-700 cursor-pointer transition-colors ${
                          isSelectedRisk ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-900 dark:text-blue-200 ring-2 ring-blue-700 inset-0' : 'hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
                        }`}
                        title={`Filter entire register by ${tierObj.tier} Risk`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          {tierObj.tier === 'Critical' && <Flame className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />}
                          {tierObj.tier === 'High' && <AlertTriangle className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />}
                          {tierObj.tier === 'Medium' && <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>}
                          {tierObj.tier === 'Low' && <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>}
                          <span>{tierObj.label}</span>
                        </div>
                        <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                          {tierObj.scoreText}
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-2.5 px-3 text-center font-black uppercase tracking-wider text-[11px] border-r border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    Total
                  </th>
                  <th className="py-2.5 px-3 text-center font-black uppercase tracking-wider text-[11px] bg-slate-100 dark:bg-slate-800">
                    Health Status
                  </th>
                </tr>
              </thead>
              
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {heatmapData.activeBuildings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400 font-bold uppercase text-xs">
                      No assets found matching the current estate criteria.
                    </td>
                  </tr>
                ) : (
                  heatmapData.activeBuildings.map((buildingName) => {
                    const rowData = heatmapData.matrix[buildingName];
                    const rowTotal = heatmapData.rowTotals[buildingName] || { count: 0, quantity: 0, overdueCount: 0 };
                    const isBuildingSelected = currentBuildingFilter === buildingName || (buildingName === 'Unassigned' && currentBuildingFilter.toUpperCase() === 'UNASSIGNED');

                    // Health Indicator Rating
                    const criticalCount = rowData?.Critical?.count || 0;
                    const highCount = rowData?.High?.count || 0;
                    const overdueCount = rowTotal.overdueCount || 0;

                    let healthBadge = (
                      <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-transparent dark:border-emerald-800 uppercase">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Optimal
                      </span>
                    );

                    if (overdueCount > 0) {
                      healthBadge = (
                        <span className="ppm-overdue-pulse inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-200 border border-red-300/80 dark:border-red-800 uppercase tabular-nums">
                          <Clock className="w-3 h-3 text-red-600 dark:text-red-400 ppm-overdue-icon-pulse" /> {overdueCount} Overdue
                        </span>
                      );
                    } else if (criticalCount > 0) {
                      healthBadge = (
                        <span className="risk-score-indicator risk-score-critical inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 border border-transparent dark:border-rose-800 uppercase tabular-nums">
                          <Flame className="w-3 h-3 text-rose-600 dark:text-rose-400" /> {criticalCount} Critical
                        </span>
                      );
                    } else if (highCount > 0) {
                      healthBadge = (
                        <span className="risk-score-indicator risk-score-high inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-transparent dark:border-amber-800 uppercase">
                          <AlertTriangle className="w-3 h-3 text-amber-700 dark:text-amber-400" /> High Care
                        </span>
                      );
                    }

                    return (
                      <tr 
                        key={buildingName} 
                        className={`transition-colors duration-100 ${isBuildingSelected ? 'bg-blue-50/70 dark:bg-blue-950/40' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'}`}
                      >
                        {/* Building Row Header */}
                        <td 
                          onClick={() => handleBuildingRowClick(buildingName)}
                          className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 cursor-pointer group"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Building2 className={`w-4 h-4 transition-colors ${isBuildingSelected ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400'}`} />
                              <span className={`font-bold text-xs uppercase ${isBuildingSelected ? 'text-blue-900 dark:text-blue-300 font-black' : 'text-slate-900 dark:text-slate-100'}`}>
                                {buildingName}
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 group-hover:text-blue-700 dark:group-hover:text-blue-400">
                              Filter
                            </span>
                          </div>
                        </td>

                        {/* Heatmap Risk Cells */}
                        {RISK_TIERS.map((tierObj) => {
                          const cell = rowData?.[tierObj.tier] || { count: 0, quantity: 0, overdueCount: 0 };
                          const isCellSelected = isBuildingSelected && currentBSRIAFilter === tierObj.tier;
                          const styling = getCellStyling(cell.count, tierObj.tier, isCellSelected);

                          return (
                            <td 
                              key={tierObj.tier}
                              onClick={() => handleCellClick(buildingName, tierObj.tier)}
                              className={`risk-heatmap-cell py-2 px-3 text-center border-r border-slate-200 dark:border-slate-800 cursor-pointer relative group ${styling}`}
                              title={`${buildingName} - ${tierObj.tier} Risk: ${cell.count} assets (${cell.quantity} total qty)${cell.overdueCount > 0 ? ` • ${cell.overdueCount} OVERDUE` : ''}`}
                            >
                              <div className="flex items-center justify-center gap-1.5">
                                <span className="text-sm font-black tracking-tight tabular-nums">
                                  {cell.count}
                                </span>
                                {cell.overdueCount > 0 && (
                                  <span className="w-2 h-2 rounded-full bg-red-600 shrink-0 ppm-overdue-icon-pulse" title={`${cell.overdueCount} Overdue`} />
                                )}
                              </div>
                              {cell.count > 0 && (
                                <div className="text-[9px] opacity-75 font-semibold leading-none mt-0.5 tabular-nums">
                                  {cell.quantity > cell.count ? `${cell.quantity} qty` : `${Math.round((cell.count / (rowTotal.count || 1)) * 100)}%`}
                                </div>
                              )}
                            </td>
                          );
                        })}

                        {/* Row Total */}
                        <td className="py-2.5 px-3 text-center font-black text-slate-900 dark:text-slate-100 bg-slate-50/50 dark:bg-slate-800/40 border-r border-slate-200 dark:border-slate-800 tabular-nums">
                          <span className="text-xs">{rowTotal.count}</span>
                          <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">{rowTotal.quantity} Qty</span>
                        </td>

                        {/* Health Status Rating Badge */}
                        <td className="py-2.5 px-3 text-center">
                          {healthBadge}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* FOOTER TOTALS ROW */}
              <tfoot>
                <tr className="bg-slate-100 dark:bg-slate-800 font-black text-slate-900 dark:text-slate-100 border-t-2 border-slate-300 dark:border-slate-700">
                  <td className="py-3 px-3 uppercase tracking-wider text-[11px] border-r border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span>Portfolio Aggregate</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">ALL SITES</span>
                  </td>
                  
                  {RISK_TIERS.map((tierObj) => {
                    const colTotal = heatmapData.colTotals[tierObj.tier];
                    const isSelectedRisk = currentBSRIAFilter === tierObj.tier;
                    const percentage = heatmapData.grandTotalCount > 0 ? Math.round((colTotal.count / heatmapData.grandTotalCount) * 100) : 0;

                    return (
                      <td 
                        key={tierObj.tier}
                        onClick={() => handleRiskHeaderClick(tierObj.tier)}
                        className={`py-3 px-3 text-center border-r border-slate-200 dark:border-slate-700 cursor-pointer transition-colors ${
                          isSelectedRisk ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-900 dark:text-blue-200 ring-2 ring-blue-700' : 'hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <div className="text-sm font-black">
                          {colTotal.count}
                        </div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 font-bold">
                          {percentage}% split
                        </div>
                      </td>
                    );
                  })}

                  <td className="py-3 px-3 text-center border-r border-slate-200 dark:border-slate-700 bg-slate-200/70 dark:bg-slate-700/60">
                    <div className="text-sm font-black">
                      {heatmapData.grandTotalCount}
                    </div>
                    <div className="text-[9px] text-slate-600 dark:text-slate-400 font-bold uppercase">
                      Physical
                    </div>
                  </td>

                  <td className="py-3 px-3 text-center">
                    {heatmapData.grandTotalOverdue > 0 ? (
                      <span className="ppm-overdue-pulse inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-200 border border-red-300/80 dark:border-red-800 uppercase tabular-nums">
                        <Clock className="w-3 h-3 text-red-600 dark:text-red-400 ppm-overdue-icon-pulse" />
                        {heatmapData.grandTotalOverdue} Total Overdue
                      </span>
                    ) : (
                      <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-transparent dark:border-emerald-800 uppercase">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> 100% Up to Date
                      </span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Heatmap Visual Legend & Portfolio Risk Distribution Bar */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            
            {/* Risk Distribution Proportional Progress Bar */}
            <div className="flex-1 max-w-md">
              <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 mb-1">
                <span>Estate Risk Distribution</span>
                <span>{heatmapData.grandTotalCount} Total Assessed Assets</span>
              </div>
              <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                <div 
                  className="bg-red-500 h-full transition-all" 
                  style={{ width: `${heatmapData.grandTotalCount > 0 ? (heatmapData.colTotals.Critical.count / heatmapData.grandTotalCount) * 100 : 0}%` }}
                  title={`Critical: ${heatmapData.colTotals.Critical.count}`}
                />
                <div 
                  className="bg-orange-500 h-full transition-all" 
                  style={{ width: `${heatmapData.grandTotalCount > 0 ? (heatmapData.colTotals.High.count / heatmapData.grandTotalCount) * 100 : 0}%` }}
                  title={`High: ${heatmapData.colTotals.High.count}`}
                />
                <div 
                  className="bg-amber-400 h-full transition-all" 
                  style={{ width: `${heatmapData.grandTotalCount > 0 ? (heatmapData.colTotals.Medium.count / heatmapData.grandTotalCount) * 100 : 0}%` }}
                  title={`Medium: ${heatmapData.colTotals.Medium.count}`}
                />
                <div 
                  className="bg-emerald-500 h-full transition-all" 
                  style={{ width: `${heatmapData.grandTotalCount > 0 ? (heatmapData.colTotals.Low.count / heatmapData.grandTotalCount) * 100 : 0}%` }}
                  title={`Low: ${heatmapData.colTotals.Low.count}`}
                />
              </div>
            </div>

            {/* Heatmap Color Scale Legend */}
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 flex items-center gap-1">
                <Info className="w-3 h-3 text-slate-400 dark:text-slate-500" /> Heatmap Intensity:
              </span>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 inline-block" />
                <span className="text-[10px]">0</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-red-100 dark:bg-red-950/60 border border-red-200 dark:border-red-800 inline-block" />
                <span className="text-[10px]">Low / Mid Density</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-red-200 dark:bg-red-900/60 border border-red-300 dark:border-red-700 inline-block" />
                <span className="text-[10px]">High Density (5+)</span>
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
});

SummaryCards.displayName = 'SummaryCards';
