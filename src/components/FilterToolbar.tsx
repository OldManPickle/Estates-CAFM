import React, { useMemo, useEffect } from 'react';
import { FilterState, ContractorSupplier, AssetItem } from '../types';
import { getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { SFG20_CODES } from '../utils/sfg20Codes';
import { findMatchingContractor, doesAssetMatchContractor } from '../utils/storage';
import { 
  Search, 
  X, 
  RotateCcw,
  Plus,
  Building2,
  MapPin,
  ShieldCheck,
  CalendarClock,
  Filter,
  Layers,
  Wrench,
  CheckCircle2,
  DollarSign
} from 'lucide-react';

export interface FilterToolbarProps {
  filters: FilterState;
  onFilterChange: (newFilters: FilterState) => void;
  onResetFilters: () => void;
  buildings: string[];
  systems: string[];
  totalFiltered: number;
  totalAssets: number;
  unassignedCount?: number;
  onOpenNewAsset?: () => void;
  contractors?: ContractorSupplier[];
  costCentres?: string[];
  assets?: AssetItem[];
}

const DEFAULT_KNOWN_COST_CENTRES = [
  'EST-LH-MECH',
  'EST-LH-ELEC',
  'EST-LH-FIRE',
  'EST-LH-PLUMB',
  'EST-LH-SEC',
  'EST-LH-CAT',
  'EST-LH-HERIT',
  'EST-LH-WATER',
  'EST-LH-LIFT',
  'EST-LH-CAP',
  'EST-WGH-FIRE',
  'EST-WGH-ELEC',
  'EST-WGH-WATER',
  'EST-WGH-LIFT',
  'EST-WGH-CAP',
  'EST-SAFE-2026',
  'EST-BURN-OPS',
  'EST-GEN-OVH',
  'EST-HOLDING-2026',
];

export const FilterToolbar: React.FC<FilterToolbarProps> = React.memo(({
  filters,
  onFilterChange,
  onResetFilters,
  buildings,
  systems,
  totalFiltered,
  totalAssets,
  unassignedCount,
  onOpenNewAsset,
  contractors = [],
  costCentres = [],
  assets = [],
}) => {
  // Auto-clear location if it was legacy 'Estate Overheads'
  useEffect(() => {
    if (filters.location && filters.location.trim().toLowerCase().includes('estate overhead')) {
      onFilterChange({ ...filters, location: '' });
    }
  }, [filters.location, filters, onFilterChange]);

  // Auto-redirect legacy 'London House Kitchen' building filter to building: 'London House'
  useEffect(() => {
    if (filters.building && filters.building.trim().toLowerCase() === 'london house kitchen') {
      onFilterChange({
        ...filters,
        building: 'London House',
        location: filters.location || 'London House Kitchen',
      });
    }
  }, [filters.building, filters, onFilterChange]);

  // Combine provided cost centres with standard defaults
  const availableCostCentres = useMemo(() => {
    const set = new Set<string>([...costCentres, ...DEFAULT_KNOWN_COST_CENTRES]);
    if (filters.costCentre) set.add(filters.costCentre);
    return Array.from(set).filter(Boolean).sort();
  }, [costCentres, filters.costCentre]);

  // Auto-populate locations based on the selected building
  const availableLocations = useMemo(() => {
    if (!assets || assets.length === 0) return [];

    let relevantAssets = assets;
    if (filters.building) {
      if (filters.building.toUpperCase() === 'UNASSIGNED' || filters.building.toLowerCase() === 'unassigned assets') {
        relevantAssets = assets.filter((a) => isUnassignedBuilding(a.building));
      } else if (filters.building.toLowerCase() === 'london house') {
        relevantAssets = assets.filter((a) => {
          const b = (a.building || '').trim().toLowerCase();
          return b === 'london house' || b === 'london house kitchen';
        });
      } else {
        relevantAssets = assets.filter((a) => a.building === filters.building);
      }
    }

    const EXCLUDED_LOCATION_NAMES = new Set(['estate overheads', 'estate overhead']);

    const map = new Map<string, number>();
    relevantAssets.forEach((a) => {
      const loc = (a.location || '').trim();
      if (loc && !EXCLUDED_LOCATION_NAMES.has(loc.toLowerCase())) {
        map.set(loc, (map.get(loc) || 0) + 1);
      } else if (a.building === 'London House Kitchen' || ((a.building || '').toLowerCase() === 'london house' && (a.assetDescription || '').toLowerCase().includes('kitchen'))) {
        map.set('London House Kitchen', (map.get('London House Kitchen') || 0) + 1);
      }
    });

    // If London House is selected, also make sure 'London House Kitchen' is in the location dropdown
    if (filters.building === 'London House') {
      const kitchenCount = assets.filter(
        (a) => a.building === 'London House Kitchen' || (a.location || '').toLowerCase().includes('kitchen')
      ).length;
      if (kitchenCount > 0 && !map.has('London House Kitchen')) {
        map.set('London House Kitchen', kitchenCount);
      }
    }

    return Array.from(map.entries())
      .filter(([name]) => !EXCLUDED_LOCATION_NAMES.has(name.toLowerCase()))
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [assets, filters.building]);

  // Dynamic list of assigned contractors combining directory and assets
  const availableContractorOptions = useMemo(() => {
    const map = new Map<string, { label: string; trade?: string; count: number }>();
    const lowerKeyMap = new Map<string, string>();

    // Seed approved contractors
    for (const c of contractors) {
      map.set(c.companyName, {
        label: c.companyName,
        trade: c.tradeCategory,
        count: 0,
      });
      lowerKeyMap.set(c.companyName.toLowerCase(), c.companyName);
    }

    // Ensure Commercial Catering Specialist is always seeded
    const cateringKey = 'Commercial Catering Specialist (Hobart & Rational Care)';
    if (!map.has(cateringKey)) {
      map.set(cateringKey, {
        label: cateringKey,
        trade: 'Catering & Kitchen Equipment',
        count: 0,
      });
      lowerKeyMap.set(cateringKey.toLowerCase(), cateringKey);
    }

    // Tally and include any contractors assigned to assets
    for (const a of assets) {
      const assigned = (a.assignedTo || '').trim();
      if (!assigned) continue;
      const lower = assigned.toLowerCase();
      if (lower === 'unassigned' || doesAssetMatchContractor(assigned, 'In-House Estates')) continue;

      const matchedContractor = findMatchingContractor(assigned, contractors);
      if (matchedContractor && map.has(matchedContractor.companyName)) {
        map.get(matchedContractor.companyName)!.count += 1;
        continue;
      }

      const matchedKey = lowerKeyMap.get(lower);
      if (matchedKey) {
        map.get(matchedKey)!.count += 1;
      } else if (
        lower.includes('commercial catering') ||
        lower.includes('hobart') ||
        lower.includes('rational')
      ) {
        map.get(cateringKey)!.count += 1;
      } else {
        map.set(assigned, {
          label: assigned,
          trade: lower.includes('catering') || lower.includes('hobart') ? 'Catering' : 'Specialist Contractor',
          count: 1,
        });
        lowerKeyMap.set(lower, assigned);
      }
    }

    return Array.from(map.entries())
      .map(([value, meta]) => ({
        value,
        label: meta.label,
        trade: meta.trade,
        count: meta.count,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [contractors, assets]);

  // Group 1 Active Check: Location & Hierarchy
  const locationActiveCount = useMemo(() => {
    return [
      Boolean(filters.building),
      Boolean(filters.location),
      Boolean(filters.assetSystem),
      Boolean(filters.assetStatus),
      Boolean(filters.costCentre),
    ].filter(Boolean).length;
  }, [filters.building, filters.location, filters.assetSystem, filters.assetStatus, filters.costCentre]);

  // Group 2 Active Check: Compliance & Risk
  const complianceActiveCount = useMemo(() => {
    return [
      Boolean(filters.sfg20Code),
      Boolean(filters.sfg20Tier),
      Boolean(filters.bsriaRisk),
    ].filter(Boolean).length;
  }, [filters.sfg20Code, filters.sfg20Tier, filters.bsriaRisk]);

  // Group 3 Active Check: PPM & Operations
  const ppmActiveCount = useMemo(() => {
    return [
      filters.ppmDueStatus !== 'all',
      Boolean(filters.ppmFrequency),
      Boolean(filters.assignedContractor),
    ].filter(Boolean).length;
  }, [filters.ppmDueStatus, filters.ppmFrequency, filters.assignedContractor]);

  const totalActiveFilterCount =
    (filters.searchQuery ? 1 : 0) +
    (filters.assetGroupFilter !== 'physical_only' ? 1 : 0) +
    locationActiveCount +
    complianceActiveCount +
    ppmActiveCount;

  const hasActiveFilters = totalActiveFilterCount > 0;

  const update = (key: keyof FilterState, value: any) => {
    onFilterChange({
      ...filters,
      [key]: value,
    });
  };

  const handleBuildingChange = (newBuilding: string) => {
    let nextLocation = filters.location || '';
    if (nextLocation && newBuilding) {
      const isUnassigned = newBuilding.toUpperCase() === 'UNASSIGNED';
      const existsInNewBuilding = assets?.some((a) => {
        const b = (a.building || '').trim().toLowerCase();
        const matchesBldg = isUnassigned
          ? !b || b === 'unassigned' || b === 'unassigned assets' || b === 'none' || b === 'n/a'
          : a.building === newBuilding;
        return matchesBldg && (a.location || '').trim().toLowerCase() === nextLocation.trim().toLowerCase();
      });
      if (!existsInNewBuilding) {
        nextLocation = '';
      }
    }
    onFilterChange({
      ...filters,
      building: newBuilding,
      location: nextLocation,
    });
  };

  // Group Clear Handlers
  const handleClearLocationGroup = () => {
    onFilterChange({
      ...filters,
      building: '',
      location: '',
      assetSystem: '',
      assetStatus: '',
      costCentre: '',
    });
  };

  const handleClearComplianceGroup = () => {
    onFilterChange({
      ...filters,
      sfg20Code: '',
      sfg20Tier: '',
      bsriaRisk: '',
    });
  };

  const handleClearPpmGroup = () => {
    onFilterChange({
      ...filters,
      ppmDueStatus: 'all',
      ppmFrequency: '',
      assignedContractor: '',
    });
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-3.5 sm:p-4 mb-4 shadow-2xs space-y-2.5">
      
      {/* Top Row: Search & Asset Group Filter Mode & Global Reset */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        
        {/* Search Input - Clean Enterprise Typography */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="filter-search-input"
            type="text"
            placeholder="Search by code, building, location, system, SFG20, contractor..."
            value={filters.searchQuery}
            onChange={(e) => update('searchQuery', e.target.value)}
            className="w-full pl-9 pr-9 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-xs focus:border-blue-700 focus:ring-1 focus:ring-blue-700/20 outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors bg-white dark:bg-slate-800 h-9 shadow-2xs"
          />
          {filters.searchQuery && (
            <button
              id="clear-filter-search"
              onClick={() => update('searchQuery', '')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 p-1 cursor-pointer"
              title="Clear search keyword"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Group Segregation Toggle (Physical vs Virtual Parents) */}
        <div className="flex items-center gap-1 p-0.5 bg-slate-100/80 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 text-xs shrink-0 self-start lg:self-auto font-medium h-9">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2 flex items-center gap-1">
            <Layers className="w-3 h-3 text-slate-400 dark:text-slate-500" />
            <span>Scope:</span>
          </span>
          <button
            id="filter-group-physical"
            onClick={() => update('assetGroupFilter', 'physical_only')}
            className={`px-2.5 py-1 rounded-md transition-all text-xs cursor-pointer ${
              filters.assetGroupFilter === 'physical_only'
                ? 'bg-blue-900 dark:bg-blue-700 text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Exclude virtual parent categories to prevent inflated task counts"
          >
            Physical Only
          </button>
          <button
            id="filter-group-all"
            onClick={() => update('assetGroupFilter', 'all')}
            className={`px-2.5 py-1 rounded-md transition-all text-xs cursor-pointer ${
              filters.assetGroupFilter === 'all'
                ? 'bg-blue-900 dark:bg-blue-700 text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Records
          </button>
          <button
            id="filter-group-parents"
            onClick={() => update('assetGroupFilter', 'parents_only')}
            className={`px-2.5 py-1 rounded-md transition-all text-xs cursor-pointer ${
              filters.assetGroupFilter === 'parents_only'
                ? 'bg-blue-900 dark:bg-blue-700 text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Virtual Parents
          </button>
        </div>

        {/* Global Reset Button in Header (if active filters) */}
        {hasActiveFilters && (
          <button
            id="header-clear-all-btn"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 hover:border-rose-200 dark:hover:border-rose-800 rounded-lg text-xs font-semibold transition-colors h-9 shrink-0 self-start lg:self-auto cursor-pointer"
            title="Reset all filter criteria across all groups"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>Clear All ({totalActiveFilterCount})</span>
          </button>
        )}

        {/* New Asset CTA Button */}
        {onOpenNewAsset && (
          <button
            id="toolbar-new-asset-btn"
            type="button"
            onClick={onOpenNewAsset}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 dark:bg-blue-700 dark:hover:bg-blue-600 rounded-lg transition-colors shadow-xs shrink-0 self-start lg:self-auto cursor-pointer h-9"
            title="Open window to register a new CAFM equipment asset"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>New Asset</span>
          </button>
        )}

      </div>

      {/* Multi-Row Grouped Dropdowns Container */}
      <div className="space-y-2 pt-0.5">

        {/* ========================================================
            ROW 1: Location & Hierarchy Group (4 Compact Columns)
           ======================================================== */}
        <div 
          id="filter-group-location" 
          className={`rounded-lg border px-3 py-2 transition-all ${
            locationActiveCount > 0 
              ? 'bg-blue-50/40 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800' 
              : 'bg-slate-50/60 dark:bg-slate-850/50 border-slate-200/80 dark:border-slate-800'
          }`}
        >
          {/* Group Header Bar with Title & Specific Clear All */}
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Location &amp; Asset Hierarchy
              </span>
              {locationActiveCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] font-black bg-blue-600 dark:bg-blue-500 text-white rounded-full">
                  {locationActiveCount} active
                </span>
              )}
            </div>

            {locationActiveCount > 0 && (
              <button
                id="clear-location-group-btn"
                type="button"
                onClick={handleClearLocationGroup}
                className="inline-flex items-center gap-1 text-[10px] font-black text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-100 bg-white dark:bg-slate-800 hover:bg-blue-100/70 dark:hover:bg-blue-900/60 border border-blue-300 dark:border-blue-700 px-2 py-0.5 rounded shadow-2xs transition-colors cursor-pointer"
                title="Clear all filters in Location & Asset Hierarchy"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Clear Group</span>
              </button>
            )}
          </div>

          {/* 5 Compact Dropdowns (Building, Location in Building, System, Status, Cost Centre) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 text-xs">
            
            {/* 1. Building */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  Building
                </label>
                {filters.building && (
                  <button
                    id="clear-filter-building"
                    type="button"
                    onClick={() => handleBuildingChange('')}
                    className="text-[9px] font-black text-blue-700 dark:text-blue-400 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                    title="Clear building filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-building-select"
                value={filters.building.toUpperCase() === 'UNASSIGNED' ? 'UNASSIGNED' : filters.building}
                onChange={(e) => handleBuildingChange(e.target.value)}
                title={filters.building ? `Selected Building: ${filters.building}` : 'Filter by building or zone'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.building 
                    ? 'border-blue-700 dark:border-blue-500 text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/60 ring-1 ring-blue-700/20 dark:ring-blue-500/20 font-bold' 
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-blue-700'
                }`}
              >
                <option value="">All Buildings</option>
                <option value="UNASSIGNED" id="option-building-unassigned">
                  Unassigned Assets{unassignedCount !== undefined ? ` (${unassignedCount})` : ''}
                </option>
                {buildings.map((b) => (
                  <option key={b} value={b} title={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* 2. Location within Building */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate flex items-center gap-1">
                  <span>{filters.building ? `Location (${filters.building})` : 'Location / Area'}</span>
                </label>
                {filters.location && (
                  <button
                    id="clear-filter-location"
                    type="button"
                    onClick={() => update('location', '')}
                    className="text-[9px] font-black text-blue-700 dark:text-blue-400 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                    title="Clear location filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-location-select"
                value={filters.location || ''}
                onChange={(e) => update('location', e.target.value)}
                title={
                  filters.location
                    ? `Selected Location: ${filters.location}${filters.building ? ` in ${filters.building}` : ''}`
                    : filters.building
                      ? `Filter by location within ${filters.building}`
                      : 'Filter by location (select a building to narrow down)'
                }
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.location
                    ? 'border-blue-700 dark:border-blue-500 text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/60 ring-1 ring-blue-700/20 dark:ring-blue-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-blue-700'
                }`}
              >
                <option value="">
                  {filters.building
                    ? `All Locations in ${filters.building} (${availableLocations.length})`
                    : `All Locations Campus-Wide (${availableLocations.length})`}
                </option>
                {availableLocations.map((loc) => (
                  <option key={loc.name} value={loc.name} title={`${loc.name} (${loc.count} assets)`}>
                    {loc.name} ({loc.count})
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Asset System */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  Asset System
                </label>
                {filters.assetSystem && (
                  <button
                    id="clear-filter-system"
                    type="button"
                    onClick={() => update('assetSystem', '')}
                    className="text-[9px] font-black text-blue-700 dark:text-blue-400 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                    title="Clear system filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-system-select"
                value={filters.assetSystem}
                onChange={(e) => update('assetSystem', e.target.value)}
                title={filters.assetSystem ? `System: ${filters.assetSystem} — Covers: ${getSystemCoverage(filters.assetSystem)}` : 'Filter by engineering discipline'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.assetSystem
                    ? 'border-blue-700 dark:border-blue-500 text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/60 ring-1 ring-blue-700/20 dark:ring-blue-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-blue-700'
                }`}
              >
                <option value="">All Systems ({systems.length})</option>
                {systems.map((s) => (
                  <option key={s} value={s} title={`${s} — Covers: ${getSystemCoverage(s)}`}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Asset Operational Status */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  Asset Status
                </label>
                {filters.assetStatus && (
                  <button
                    id="clear-filter-status"
                    type="button"
                    onClick={() => update('assetStatus', '')}
                    className="text-[9px] font-black text-blue-700 dark:text-blue-400 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                    title="Clear status filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-status-select"
                value={filters.assetStatus}
                onChange={(e) => update('assetStatus', e.target.value)}
                title={filters.assetStatus ? `Status: ${filters.assetStatus}` : 'Filter by operational status'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.assetStatus
                    ? 'border-blue-700 dark:border-blue-500 text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/60 ring-1 ring-blue-700/20 dark:ring-blue-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-blue-700'
                }`}
              >
                <option value="">All Asset Statuses</option>
                <option value="Active">Active (Operational)</option>
                <option value="Under Repair">Under Repair / Degraded</option>
                <option value="Decommissioned">Decommissioned</option>
                <option value="Redundant">Redundant</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            {/* 5. Cost Centre */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate flex items-center gap-1">
                  <span>Cost Centre</span>
                </label>
                {filters.costCentre && (
                  <button
                    id="clear-filter-cost-centre"
                    type="button"
                    onClick={() => update('costCentre', '')}
                    className="text-[9px] font-black text-blue-700 dark:text-blue-400 hover:text-red-700 dark:hover:text-red-400 p-0.5"
                    title="Clear cost centre filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-cost-centre-select"
                value={filters.costCentre}
                onChange={(e) => update('costCentre', e.target.value)}
                title={filters.costCentre ? `Cost Centre: ${filters.costCentre}` : 'Filter by Estates budget / general ledger cost centre'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.costCentre
                    ? 'border-blue-700 dark:border-blue-500 text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/60 ring-1 ring-blue-700/20 dark:ring-blue-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-blue-700'
                }`}
              >
                <option value="">All Cost Centres ({availableCostCentres.length})</option>
                {availableCostCentres.map((cc) => (
                  <option key={cc} value={cc} title={cc}>{cc}</option>
                ))}
              </select>
            </div>

          </div>
        </div>

        {/* ========================================================
            ROW 2: Compliance & Risk Standards (3 Compact Columns)
           ======================================================== */}
        <div 
          id="filter-group-compliance" 
          className={`rounded-lg border px-3 py-2 transition-all ${
            complianceActiveCount > 0 
              ? 'bg-amber-50/40 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800' 
              : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800'
          }`}
        >
          {/* Group Header Bar with Title & Specific Clear All */}
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Compliance &amp; Risk Standards (SFG20 / BSRIA)
              </span>
              {complianceActiveCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] font-black bg-amber-600 dark:bg-amber-500 text-white rounded-full">
                  {complianceActiveCount} active
                </span>
              )}
            </div>

            {complianceActiveCount > 0 && (
              <button
                id="clear-compliance-group-btn"
                type="button"
                onClick={handleClearComplianceGroup}
                className="inline-flex items-center gap-1 text-[10px] font-black text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 bg-white dark:bg-slate-800 hover:bg-amber-100/70 dark:hover:bg-amber-900/50 border border-amber-300 dark:border-amber-700 px-2 py-0.5 rounded shadow-2xs transition-colors cursor-pointer"
                title="Clear all filters in Compliance & Risk Standards"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Clear Group</span>
              </button>
            )}
          </div>

          {/* 3 Compact Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-3 gap-2 pt-2 text-xs">
            
            {/* 1. SFG20 Discipline */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  SFG20 Discipline
                </label>
                {filters.sfg20Code && (
                  <button
                    id="clear-filter-sfg20-code"
                    type="button"
                    onClick={() => update('sfg20Code', '')}
                    className="text-[9px] font-black text-amber-700 dark:text-amber-400 hover:text-red-700 dark:hover:text-red-400 p-0.5 cursor-pointer"
                    title="Clear SFG20 discipline filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-sfg20-code-select"
                value={filters.sfg20Code}
                onChange={(e) => update('sfg20Code', e.target.value)}
                title={filters.sfg20Code ? `SFG20 Discipline: ${SFG20_CODES.find(c => c.code === filters.sfg20Code)?.meaning || filters.sfg20Code}` : 'Filter by SFG20 standard schedule code and discipline'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.sfg20Code
                    ? 'border-amber-600 dark:border-amber-500 text-amber-950 dark:text-amber-200 bg-amber-50/60 dark:bg-amber-950/60 ring-1 ring-amber-600/20 dark:ring-amber-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-amber-600'
                }`}
              >
                <option value="">All SFG20 Disciplines ({SFG20_CODES.length})</option>
                {SFG20_CODES.map((item) => (
                  <option key={item.code} value={item.code} title={`${item.code} — ${item.meaning}`}>
                    {item.code} — {item.meaning}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. SFG20 Compliance Tier */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  SFG20 Compliance Tier
                </label>
                {filters.sfg20Tier && (
                  <button
                    id="clear-filter-sfg20-tier"
                    type="button"
                    onClick={() => update('sfg20Tier', '')}
                    className="text-[9px] font-black text-amber-700 dark:text-amber-400 hover:text-red-700 dark:hover:text-red-400 p-0.5 cursor-pointer"
                    title="Clear compliance tier filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-sfg20-select"
                value={filters.sfg20Tier}
                onChange={(e) => update('sfg20Tier', e.target.value)}
                title={filters.sfg20Tier ? `SFG20 Tier: ${filters.sfg20Tier}` : 'Filter by statutory or mandatory compliance tier'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.sfg20Tier
                    ? 'border-amber-600 dark:border-amber-500 text-amber-950 dark:text-amber-200 bg-amber-50/60 dark:bg-amber-950/60 ring-1 ring-amber-600/20 dark:ring-amber-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-amber-600'
                }`}
              >
                <option value="">All Compliance Tiers</option>
                <option value="Statutory" title="Statutory — Legal requirement under UK law (Red)">Statutory (Red - Legal)</option>
                <option value="Mandatory" title="Mandatory — Building Regs / OEM / CIBSE Standards (Orange)">Mandatory (Orange - Standard)</option>
                <option value="Discretionary" title="Discretionary — Good engineering practice (Blue)">Discretionary (Blue - Advisory)</option>
              </select>
            </div>

            {/* 3. BSRIA Risk Rating */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  BSRIA Risk Rating
                </label>
                {filters.bsriaRisk && (
                  <button
                    id="clear-filter-bsria-risk"
                    type="button"
                    onClick={() => update('bsriaRisk', '')}
                    className="text-[9px] font-black text-amber-700 dark:text-amber-400 hover:text-red-700 dark:hover:text-red-400 p-0.5 cursor-pointer"
                    title="Clear BSRIA risk filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-bsria-select"
                value={filters.bsriaRisk}
                onChange={(e) => update('bsriaRisk', e.target.value)}
                title={filters.bsriaRisk ? `BSRIA Risk: ${filters.bsriaRisk}` : 'Filter by BSRIA BG 22/2012 risk level'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.bsriaRisk
                    ? 'border-amber-600 dark:border-amber-500 text-amber-950 dark:text-amber-200 bg-amber-50/60 dark:bg-amber-950/60 ring-1 ring-amber-600/20 dark:ring-amber-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-amber-600'
                }`}
              >
                <option value="">All Risk Levels</option>
                <option value="Critical" title="Critical — Severity Score 5: Life safety & legal shut down">Critical (Score 5 - Critical)</option>
                <option value="High" title="High — Severity Score 4: Major operational interruption">High (Score 4 - High)</option>
                <option value="Medium" title="Medium — Severity Score 3: Moderate building impact">Medium (Score 3 - Medium)</option>
                <option value="Low" title="Low — Severity Score 1-2: Minor inconvenience">Low (Score 1-2 - Low)</option>
              </select>
            </div>

          </div>
        </div>

        {/* ========================================================
            ROW 3: PPM & CAFM Operations Group (3 Compact Columns)
           ======================================================== */}
        <div 
          id="filter-group-ppm" 
          className={`rounded-lg border px-3 py-2 transition-all ${
            ppmActiveCount > 0 
              ? 'bg-emerald-50/40 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800' 
              : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800'
          }`}
        >
          {/* Group Header Bar with Title & Specific Clear All */}
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                PPM Schedules &amp; Contractor Operations
              </span>
              {ppmActiveCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] font-black bg-emerald-600 dark:bg-emerald-500 text-white rounded-full">
                  {ppmActiveCount} active
                </span>
              )}
            </div>

            {ppmActiveCount > 0 && (
              <button
                id="clear-ppm-group-btn"
                type="button"
                onClick={handleClearPpmGroup}
                className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-800 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-100 bg-white dark:bg-slate-800 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-700 px-2 py-0.5 rounded shadow-2xs transition-colors cursor-pointer"
                title="Clear all filters in PPM Schedules & Contractor Operations"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Clear Group</span>
              </button>
            )}
          </div>

          {/* 3 Compact Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-3 gap-2 pt-2 text-xs">
            
            {/* 1. PPM Schedule Status */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  PPM Due Status
                </label>
                {filters.ppmDueStatus && filters.ppmDueStatus !== 'all' && (
                  <button
                    id="clear-filter-ppm-status"
                    type="button"
                    onClick={() => update('ppmDueStatus', 'all')}
                    className="text-[9px] font-black text-emerald-700 dark:text-emerald-400 hover:text-red-700 dark:hover:text-red-400 p-0.5 cursor-pointer"
                    title="Clear PPM due status filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-ppm-status-select"
                value={filters.ppmDueStatus}
                onChange={(e) => update('ppmDueStatus', e.target.value)}
                title={filters.ppmDueStatus ? `PPM Status: ${filters.ppmDueStatus}` : 'Filter by PPM maintenance due status'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.ppmDueStatus && filters.ppmDueStatus !== 'all'
                    ? 'border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/60 ring-1 ring-emerald-600/20 dark:ring-emerald-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-emerald-600'
                }`}
              >
                <option value="all">All Schedules</option>
                <option value="overdue" title="Overdue — Past PPM due date (Action required)">Overdue (Red - Action Required)</option>
                <option value="due_30_days" title="Due in 30 Days — Upcoming maintenance due within 30 days">Due in ≤30 Days (Yellow)</option>
                <option value="scheduled" title="Scheduled — Active future PPM date configured">Scheduled (Upcoming)</option>
                <option value="unscheduled" title="Unscheduled — No active PPM date set">Unscheduled</option>
              </select>
            </div>

            {/* 2. PPM Frequency (SFG20 Standard) */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate">
                  PPM Frequency
                </label>
                {filters.ppmFrequency && (
                  <button
                    id="clear-filter-frequency"
                    type="button"
                    onClick={() => update('ppmFrequency', '')}
                    className="text-[9px] font-black text-emerald-700 dark:text-emerald-400 hover:text-red-700 dark:hover:text-red-400 p-0.5 cursor-pointer"
                    title="Clear frequency filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-frequency-select"
                value={filters.ppmFrequency}
                onChange={(e) => update('ppmFrequency', e.target.value)}
                title={filters.ppmFrequency ? `PPM Frequency: ${filters.ppmFrequency}` : 'Filter by SFG20 maintenance frequency'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.ppmFrequency
                    ? 'border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/60 ring-1 ring-emerald-600/20 dark:ring-emerald-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-emerald-600'
                }`}
              >
                <option value="">All Frequencies</option>
                <option value="Daily" title="Daily SFG20 Routine Inspections">Daily (SFG20)</option>
                <option value="Weekly" title="Weekly SFG20 Inspections (Fire alarms, flushing)">Weekly (SFG20)</option>
                <option value="Monthly" title="Monthly SFG20 Inspections (ACOP L8 / Lifts / Emergency lights)">Monthly (SFG20 - ACOP L8 / Lifts)</option>
                <option value="Bi-Monthly" title="Bi-Monthly SFG20 Inspections (F-Gas chillers & VRF)">Bi-Monthly (SFG20 - F-Gas / Chillers)</option>
                <option value="Quarterly" title="Quarterly SFG20 Inspections (AHU, BMS, pumps)">Quarterly (SFG20 - AHU / BMS / Pumps)</option>
                <option value="Semi-Annual" title="Semi-Annual SFG20 Inspections (LOLER, eyebolts, TR19 ductwork)">Semi-Annual (SFG20 - LOLER / TR19)</option>
                <option value="Annual" title="Annual SFG20 Major Service (Gas, dampers, calorifiers)">Annual (SFG20 - Gas / Dampers / CWST)</option>
                <option value="2-Year" title="2-Year SFG20 Periodic Reviews & testing">2-Year (SFG20 - Risk Reviews)</option>
                <option value="3-Year" title="3-Year SFG20 Periodic Servicing">3-Year (SFG20)</option>
                <option value="5-Year" title="5-Year SFG20 Fixed Electrical Testing (EICR)">5-Year (SFG20 - EICR Testing)</option>
                <option value="None" title="None / Discretionary maintenance schedule">None / Discretionary</option>
              </select>
            </div>

            {/* 3. Assigned Contractor / CAFM Supplier */}
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-400 uppercase truncate flex items-center gap-1">
                  <span>Assigned Contractor</span>
                </label>
                {filters.assignedContractor && (
                  <button
                    id="clear-filter-contractor"
                    type="button"
                    onClick={() => update('assignedContractor', '')}
                    className="text-[9px] font-black text-emerald-700 dark:text-emerald-400 hover:text-red-700 dark:hover:text-red-400 p-0.5 cursor-pointer"
                    title="Clear contractor filter"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <select
                id="filter-contractor-select"
                value={filters.assignedContractor || ''}
                onChange={(e) => update('assignedContractor', e.target.value)}
                title={filters.assignedContractor ? `Contractor: ${filters.assignedContractor}` : 'Filter by assigned contractor or supplier'}
                className={`w-full h-8 py-1 pl-2.5 pr-7 bg-white dark:bg-slate-800 border rounded-md font-semibold text-xs transition-colors outline-none truncate ${
                  filters.assignedContractor
                    ? 'border-emerald-600 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/60 ring-1 ring-emerald-600/20 dark:ring-emerald-500/20 font-bold'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 focus:border-emerald-600'
                }`}
              >
                <option value="">All Contractors</option>
                <option value="In-House Estates" title="In-House Estates Team">In-House Estates</option>
                {availableContractorOptions.map((opt) => (
                  <option key={opt.value} value={opt.value} title={`${opt.label}${opt.trade ? ` — ${opt.trade}` : ''}`}>
                    {opt.label}{opt.trade ? ` (${opt.trade})` : ''}{opt.count > 0 ? ` [${opt.count}]` : ''}
                  </option>
                ))}
                <option value="__unassigned__" title="Assets with no contractor assigned">Unassigned</option>
              </select>
            </div>

          </div>
        </div>

      </div>

      {/* Results Bar & Active Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2.5 border-t-2 border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-slate-700 dark:text-slate-300 tabular-nums">
            SHOWING <strong className="text-blue-900 dark:text-blue-400 font-black">{totalFiltered}</strong> OF <strong className="text-slate-800 dark:text-slate-200 font-black">{totalAssets}</strong> RECORDS
          </span>

          {filters.assetGroupFilter === 'physical_only' && (
            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-black border border-slate-200 dark:border-slate-700">
              PHYSICAL ONLY
            </span>
          )}

          {/* Active Criteria Dismissible Chips */}
          {filters.building && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 px-2 py-0.5 rounded font-black border border-blue-200 dark:border-blue-800">
              <span>BLDG: {filters.building}</span>
              <button
                type="button"
                onClick={() => handleBuildingChange('')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove building filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.location && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 px-2 py-0.5 rounded font-black border border-blue-200 dark:border-blue-800">
              <span>LOC: {filters.location}</span>
              <button
                type="button"
                onClick={() => update('location', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove location filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.assetSystem && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 px-2 py-0.5 rounded font-black border border-blue-200 dark:border-blue-800">
              <span>SYS: {filters.assetSystem}</span>
              <button
                type="button"
                onClick={() => update('assetSystem', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove system filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.assetStatus && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 px-2 py-0.5 rounded font-black border border-blue-200 dark:border-blue-800">
              <span>STATUS: {filters.assetStatus}</span>
              <button
                type="button"
                onClick={() => update('assetStatus', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove status filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.costCentre && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 px-2 py-0.5 rounded font-black border border-blue-200 dark:border-blue-800">
              <span>CC: {filters.costCentre}</span>
              <button
                type="button"
                onClick={() => update('costCentre', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove cost centre filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.sfg20Code && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded font-black border border-amber-300 dark:border-amber-800">
              <span>SFG20: {filters.sfg20Code}</span>
              <button
                type="button"
                onClick={() => update('sfg20Code', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove SFG20 discipline filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.sfg20Tier && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded font-black border border-amber-300 dark:border-amber-800">
              <span>TIER: {filters.sfg20Tier}</span>
              <button
                type="button"
                onClick={() => update('sfg20Tier', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove tier filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.bsriaRisk && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded font-black border border-amber-300 dark:border-amber-800">
              <span>RISK: {filters.bsriaRisk}</span>
              <button
                type="button"
                onClick={() => update('bsriaRisk', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove risk filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.ppmDueStatus && filters.ppmDueStatus !== 'all' && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 px-2 py-0.5 rounded font-black border border-emerald-300 dark:border-emerald-800">
              <span>PPM: {filters.ppmDueStatus}</span>
              <button
                type="button"
                onClick={() => update('ppmDueStatus', 'all')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove PPM status filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.ppmFrequency && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 px-2 py-0.5 rounded font-black border border-emerald-300 dark:border-emerald-800">
              <span>FREQ: {filters.ppmFrequency}</span>
              <button
                type="button"
                onClick={() => update('ppmFrequency', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove frequency filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}

          {filters.assignedContractor && (
            <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 px-2 py-0.5 rounded font-black border border-emerald-300 dark:border-emerald-800">
              <span>VENDOR: {filters.assignedContractor}</span>
              <button
                type="button"
                onClick={() => update('assignedContractor', '')}
                className="hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                title="Remove contractor filter"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}
        </div>

        {hasActiveFilters && (
          <button
            id="clear-all-filters-btn"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-700 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 border border-slate-300 dark:border-slate-700 hover:border-red-300 dark:hover:border-red-800 rounded-md text-xs font-black transition-colors uppercase tracking-wider shrink-0 cursor-pointer"
            title="Reset all filter criteria"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET ALL FILTERS ({totalActiveFilterCount})</span>
          </button>
        )}
      </div>

    </div>
  );
});

FilterToolbar.displayName = 'FilterToolbar';
