import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  FileSpreadsheet,
  Filter,
  Mail,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
  Wrench,
  Briefcase,
  ArrowUpRight,
  X,
} from 'lucide-react';
import { AssetItem, ContractorSupplier } from '../../types';
import {
  buildMonthlyContractorBriefText,
  buildMonthlyContractorMailto,
  buildRolling12MonthPpmSchedule,
  MonthlyContractorGroup,
  RollingMonthBucket,
} from '../../utils/monthlyPpmSchedule';

interface MonthlyPpmScheduleViewProps {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  buildings: string[];
  activeCompanyName: string;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenContractorPassport: (contractor: ContractorSupplier) => void;
  onViewCompanyAssetsInRegister?: (companyName: string) => void;
  onExportPpmSchedule?: () => void;
  onCompletePpmAsset?: (asset: AssetItem) => void;
  onCompletePpmGroup?: (group: MonthlyContractorGroup, monthLabel: string) => void;
  onCompletePpmMonthBatch?: (assets: AssetItem[], monthLabel: string) => void;
}

interface FilteredMonthProjection {
  bucket: RollingMonthBucket;
  groups: MonthlyContractorGroup[];
  taskCount: number;
  uniqueAssetsCount: number;
  servicingCompaniesCount: number;
  unassignedCount: number;
  statutoryCount: number;
  mandatoryCount: number;
  majorAnnualCount: number;
  overdueCount: number;
  totalEstimatedHours: number;
}

function formatDateUk(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return isoDate;
  return `${d} ${monthNames[idx]} ${y}`;
}

export const MonthlyPpmScheduleView: React.FC<MonthlyPpmScheduleViewProps> = React.memo(({
  assets,
  contractors,
  buildings,
  activeCompanyName,
  onOpenAssetPassport,
  onOpenContractorPassport,
  onViewCompanyAssetsInRegister,
  onExportPpmSchedule,
  onCompletePpmAsset,
  onCompletePpmGroup,
  onCompletePpmMonthBatch,
}) => {
  // Rolling 12-month schedule anchored to today's calendar month
  const rollingSchedule = useMemo(
    () => buildRolling12MonthPpmSchedule(assets, contractors),
    [assets, contractors]
  );

  const currentMonthId = rollingSchedule[0]?.id || '';
  const [selectedMonthId, setSelectedMonthId] = useState<string>(currentMonthId);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState('All');
  const [selectedCompanyKey, setSelectedCompanyKey] = useState('All');
  const [selectedTier, setSelectedTier] = useState('All');
  const [majorAnnualOnly, setMajorAnnualOnly] = useState(false);

  // Quick servicing company dropdown state
  const [isCompanyMenuOpen, setIsCompanyMenuOpen] = useState(false);
  const [companyMenuSearch, setCompanyMenuSearch] = useState('');
  const companyDropdownRef = useRef<HTMLDivElement>(null);
  const companySearchInputRef = useRef<HTMLInputElement>(null);

  // Collapsible accordion state (store collapsed keys so newly surfaced groups default open)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Inline clipboard confirmation per group key
  const [copiedGroupKey, setCopiedGroupKey] = useState<string | null>(null);

  // Close quick company filter dropdown on outside click or Escape
  useEffect(() => {
    if (!isCompanyMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        companyDropdownRef.current &&
        !companyDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCompanyMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCompanyMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.setTimeout(() => companySearchInputRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCompanyMenuOpen]);

  // Ensure selectedMonthId stays valid if company changes or clock crosses a month
  useEffect(() => {
    if (rollingSchedule.length > 0 && !rollingSchedule.some((m) => m.id === selectedMonthId)) {
      setSelectedMonthId(rollingSchedule[0].id);
    }
  }, [rollingSchedule, selectedMonthId]);

  // Distinct servicing company options with rolling 12-month aggregates
  const companyFilterOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        kind: MonthlyContractorGroup['kind'];
        tradeCategory: string;
        contractor: ContractorSupplier | null;
        totalTasks12m: number;
        uniqueAssetIds: Set<string>;
        statutory12m: number;
        totalHours12m: number;
        activeMonthIds: string[];
      }
    >();

    for (const month of rollingSchedule) {
      for (const group of month.groups) {
        let existing = map.get(group.key);
        if (!existing) {
          existing = {
            key: group.key,
            label: group.displayName,
            kind: group.kind,
            tradeCategory: group.tradeCategory,
            contractor: group.contractor,
            totalTasks12m: 0,
            uniqueAssetIds: new Set<string>(),
            statutory12m: 0,
            totalHours12m: 0,
            activeMonthIds: [],
          };
          map.set(group.key, existing);
        }
        existing.totalTasks12m += group.taskCount;
        existing.statutory12m += group.statutoryCount;
        existing.totalHours12m += group.totalEstimatedHours;
        existing.activeMonthIds.push(month.id);
        for (const entry of group.entries) {
          existing.uniqueAssetIds.add(entry.asset.id);
        }
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        key: item.key,
        label: item.label,
        kind: item.kind,
        tradeCategory: item.tradeCategory,
        contractor: item.contractor,
        totalTasks12m: item.totalTasks12m,
        uniqueAssets12m: item.uniqueAssetIds.size,
        statutory12m: item.statutory12m,
        totalHours12m: Math.round(item.totalHours12m * 10) / 10,
        activeMonthsCount: item.activeMonthIds.length,
        activeMonthIds: item.activeMonthIds,
      }))
      .sort((a, b) => {
        const rank = (k: MonthlyContractorGroup['kind']) =>
          k === 'contractor' ? 0 : k === 'unlisted_contractor' ? 1 : k === 'in_house' ? 2 : 3;
        const rDiff = rank(a.kind) - rank(b.kind);
        if (rDiff !== 0) return rDiff;
        if (b.totalTasks12m !== a.totalTasks12m) return b.totalTasks12m - a.totalTasks12m;
        return a.label.localeCompare(b.label);
      });
  }, [rollingSchedule]);

  const totalTasksAllCompanies12m = useMemo(
    () => rollingSchedule.reduce((sum, month) => sum + month.totalTasks, 0),
    [rollingSchedule]
  );

  const selectedCompanyOption = useMemo(
    () =>
      selectedCompanyKey === 'All'
        ? null
        : companyFilterOptions.find((opt) => opt.key === selectedCompanyKey) || null,
    [companyFilterOptions, selectedCompanyKey]
  );

  useEffect(() => {
    if (
      selectedCompanyKey !== 'All' &&
      !companyFilterOptions.some((opt) => opt.key === selectedCompanyKey)
    ) {
      setSelectedCompanyKey('All');
    }
  }, [companyFilterOptions, selectedCompanyKey]);

  const visibleCompanyMenuOptions = useMemo(() => {
    const q = companyMenuSearch.trim().toLowerCase();
    if (!q) return companyFilterOptions;
    return companyFilterOptions.filter((opt) =>
      `${opt.label} ${opt.tradeCategory}`.toLowerCase().includes(q)
    );
  }, [companyFilterOptions, companyMenuSearch]);

  const handleSelectCompanyQuickFilter = (companyKey: string) => {
    setSelectedCompanyKey(companyKey);
    setIsCompanyMenuOpen(false);
    setCompanyMenuSearch('');

    // If the chosen servicing company has no work in the currently selected month,
    // jump immediately to the first upcoming month where they are scheduled.
    if (companyKey !== 'All') {
      const option = companyFilterOptions.find((opt) => opt.key === companyKey);
      if (option && option.activeMonthIds.length > 0 && !option.activeMonthIds.includes(selectedMonthId)) {
        setSelectedMonthId(option.activeMonthIds[0]);
      }
    }
  };

  const buildingFilterOptions = useMemo(() => {
    const set = new Set<string>(buildings.filter(Boolean));
    for (const month of rollingSchedule) {
      for (const group of month.groups) {
        for (const b of group.buildings) {
          if (b) set.add(b);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [buildings, rollingSchedule]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedBuilding !== 'All' ||
    selectedCompanyKey !== 'All' ||
    selectedTier !== 'All' ||
    majorAnnualOnly;

  // Apply active filters across all 12 months so the month selector strip reflects filtered counts immediately
  const filteredMonths = useMemo<FilteredMonthProjection[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    return rollingSchedule.map((bucket) => {
      const filteredGroups: MonthlyContractorGroup[] = [];
      const uniqueAssetIds = new Set<string>();
      let taskCount = 0;
      let statutoryCount = 0;
      let mandatoryCount = 0;
      let majorAnnualCount = 0;
      let overdueCount = 0;
      let totalEstimatedHours = 0;
      let unassignedCount = 0;

      for (const group of bucket.groups) {
        if (selectedCompanyKey !== 'All' && group.key !== selectedCompanyKey) {
          continue;
        }

        const matchedEntries = group.entries.filter((entry) => {
          const { asset, task } = entry;
          if (selectedBuilding !== 'All' && (asset.building || task.building) !== selectedBuilding) {
            return false;
          }
          if (selectedTier !== 'All' && asset.sfg20Tier !== selectedTier) {
            return false;
          }
          if (majorAnnualOnly && !task.is_major_annual) {
            return false;
          }
          if (q) {
            const haystack = [
              asset.assetCode,
              asset.assetDescription,
              asset.building,
              asset.location,
              asset.assetSystem,
              asset.sfg20Code,
              asset.sfg20Tier,
              group.displayName,
              group.tradeCategory,
              task.task_frequency,
              asset.permitRequired,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

        if (matchedEntries.length === 0) continue;

        const groupAssetIds = new Set<string>();
        const groupBuildings = new Set<string>();
        let gStat = 0;
        let gMand = 0;
        let gDisc = 0;
        let gMajor = 0;
        let gOverdue = 0;
        let gHours = 0;

        for (const entry of matchedEntries) {
          groupAssetIds.add(entry.asset.id);
          uniqueAssetIds.add(entry.asset.id);
          const b = (entry.asset.building || entry.task.building || '').trim();
          if (b) groupBuildings.add(b);
          if (entry.asset.sfg20Tier === 'Statutory') gStat += 1;
          else if (entry.asset.sfg20Tier === 'Mandatory') gMand += 1;
          else gDisc += 1;
          if (entry.task.is_major_annual) gMajor += 1;
          if (entry.isOverdue) gOverdue += 1;
          gHours += Number(entry.task.estimated_hours ?? entry.asset.estimatedHours ?? 0) || 0;
        }

        filteredGroups.push({
          ...group,
          entries: matchedEntries,
          uniqueAssetCount: groupAssetIds.size,
          taskCount: matchedEntries.length,
          statutoryCount: gStat,
          mandatoryCount: gMand,
          discretionaryCount: gDisc,
          majorAnnualCount: gMajor,
          overdueCount: gOverdue,
          totalEstimatedHours: Math.round(gHours * 10) / 10,
          buildings: Array.from(groupBuildings).sort((a, b) => a.localeCompare(b)),
        });

        taskCount += matchedEntries.length;
        statutoryCount += gStat;
        mandatoryCount += gMand;
        majorAnnualCount += gMajor;
        overdueCount += gOverdue;
        totalEstimatedHours += gHours;
        if (group.kind === 'unassigned') {
          unassignedCount += matchedEntries.length;
        }
      }

      const servicingCompaniesCount = filteredGroups.filter((g) => g.kind !== 'unassigned').length;

      return {
        bucket,
        groups: filteredGroups,
        taskCount,
        uniqueAssetsCount: uniqueAssetIds.size,
        servicingCompaniesCount,
        unassignedCount,
        statutoryCount,
        mandatoryCount,
        majorAnnualCount,
        overdueCount,
        totalEstimatedHours: Math.round(totalEstimatedHours * 10) / 10,
      };
    });
  }, [
    rollingSchedule,
    searchQuery,
    selectedBuilding,
    selectedCompanyKey,
    selectedTier,
    majorAnnualOnly,
  ]);

  const activeProjection = useMemo(
    () =>
      filteredMonths.find((m) => m.bucket.id === selectedMonthId) ||
      filteredMonths[0] ||
      null,
    [filteredMonths, selectedMonthId]
  );

  // Nearest month with scheduled tasks (for empty-state quick jump)
  const nextPopulatedMonth = useMemo(() => {
    if (!activeProjection) return null;
    const currentIdx = filteredMonths.findIndex((m) => m.bucket.id === activeProjection.bucket.id);
    for (let offset = 1; offset < filteredMonths.length; offset++) {
      const candidate = filteredMonths[(currentIdx + offset) % filteredMonths.length];
      if (candidate.taskCount > 0) return candidate;
    }
    return null;
  }, [filteredMonths, activeProjection]);

  const allGroupsExpanded = useMemo(() => {
    if (!activeProjection || activeProjection.groups.length === 0) return true;
    return activeProjection.groups.every((g) => !collapsedGroups[g.key]);
  }, [activeProjection, collapsedGroups]);

  const handleToggleAllGroups = () => {
    if (!activeProjection) return;
    if (allGroupsExpanded) {
      const next: Record<string, boolean> = {};
      for (const g of activeProjection.groups) {
        next[g.key] = true;
      }
      setCollapsedGroups(next);
    } else {
      setCollapsedGroups({});
    }
  };

  const handleToggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedBuilding('All');
    setSelectedCompanyKey('All');
    setSelectedTier('All');
    setMajorAnnualOnly(false);
  };

  const handleCopyBrief = async (group: MonthlyContractorGroup, monthLabel: string) => {
    const text = buildMonthlyContractorBriefText(group, monthLabel, activeCompanyName);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedGroupKey(group.key);
      window.setTimeout(() => {
        setCopiedGroupKey((current) => (current === group.key ? null : current));
      }, 2200);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedGroupKey(group.key);
      window.setTimeout(() => {
        setCopiedGroupKey((current) => (current === group.key ? null : current));
      }, 2200);
    }
  };

  if (!activeProjection) {
    return null;
  }

  const { bucket } = activeProjection;

  return (
    <div id="monthly-ppm-schedule-view" className="space-y-5">
      {/* Top Operational Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">
            <CalendarRange className="w-3.5 h-3.5" />
            <span>Rolling 12-Month Planned Maintenance</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400">{activeCompanyName}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly PPM Schedule &amp; Servicing Companies
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Select a month to inspect scheduled assets grouped by their responsible servicing company and issue monthly briefs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Quick Servicing Company Filter Dropdown */}
          <div className="relative" ref={companyDropdownRef}>
            <div className="flex items-center">
              <button
                id="ppm-quick-company-filter-btn"
                type="button"
                onClick={() => setIsCompanyMenuOpen((prev) => !prev)}
                aria-expanded={isCompanyMenuOpen}
                aria-haspopup="listbox"
                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedCompanyOption
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-200 rounded-l-lg'
                    : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg'
                }`}
                title="Quick filter PPM schedule by servicing company"
              >
                <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="max-w-[200px] truncate">
                  {selectedCompanyOption
                    ? selectedCompanyOption.label
                    : `All Servicing Companies (${companyFilterOptions.length})`}
                </span>
                {selectedCompanyOption && (
                  <span className="font-mono tabular-nums text-[11px] text-blue-700 dark:text-blue-300">
                    {selectedCompanyOption.totalTasks12m}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                    isCompanyMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {selectedCompanyOption && (
                <button
                  type="button"
                  onClick={() => handleSelectCompanyQuickFilter('All')}
                  className="inline-flex items-center justify-center px-2 py-1.5 text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/70 border border-l-0 border-blue-300 dark:border-blue-800 rounded-r-lg transition-colors cursor-pointer"
                  title="Clear servicing company filter"
                  aria-label="Clear servicing company filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isCompanyMenuOpen && (
              <div
                id="ppm-quick-company-filter-menu"
                role="listbox"
                aria-label="Filter by servicing company"
                className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-40 overflow-hidden"
              >
                <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={companySearchInputRef}
                      type="text"
                      value={companyMenuSearch}
                      onChange={(e) => setCompanyMenuSearch(e.target.value)}
                      placeholder="Find servicing company or trade..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedCompanyKey === 'All'}
                    onClick={() => handleSelectCompanyQuickFilter('All')}
                    className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      selectedCompanyKey === 'All'
                        ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">All Servicing Companies</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                        {companyFilterOptions.length}{' '}
                        {companyFilterOptions.length === 1 ? 'servicing group' : 'servicing groups'} across 12 months
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        {totalTasksAllCompanies12m} tasks
                      </span>
                      {selectedCompanyKey === 'All' && (
                        <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      )}
                    </div>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  {visibleCompanyMenuOptions.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      No servicing companies match &ldquo;{companyMenuSearch}&rdquo;
                    </div>
                  ) : (
                    visibleCompanyMenuOptions.map((opt) => {
                      const isSelected = selectedCompanyKey === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectCompanyQuickFilter(opt.key)}
                          className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <span className="mt-0.5 shrink-0">
                              {opt.kind === 'contractor' ? (
                                <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                              ) : opt.kind === 'in_house' ? (
                                <Wrench className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : opt.kind === 'unassigned' ? (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              ) : (
                                <Briefcase className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className={`truncate ${isSelected ? 'font-semibold' : 'font-medium'}`}>
                                {opt.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {opt.tradeCategory}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-right">
                            <div className="font-mono tabular-nums text-[11px] leading-tight">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {opt.totalTasks12m} {opt.totalTasks12m === 1 ? 'task' : 'tasks'}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {opt.activeMonthsCount} {opt.activeMonthsCount === 1 ? 'mo' : 'mos'}
                                {opt.statutory12m > 0 && (
                                  <span className="text-rose-600 dark:text-rose-400">
                                    {' '}· {opt.statutory12m} Stat
                                  </span>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {selectedMonthId !== currentMonthId && (
            <button
              type="button"
              onClick={() => setSelectedMonthId(currentMonthId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Current Month</span>
            </button>
          )}
          {onExportPpmSchedule && (
            <button
              type="button"
              onClick={onExportPpmSchedule}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export 52-Wk Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* Focused Servicing Company 12-Month Summary Strip */}
      {selectedCompanyOption && (
        <div
          id="ppm-focused-company-banner"
          className="bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Focused Servicing Company
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {selectedCompanyOption.label}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
              <span>{selectedCompanyOption.tradeCategory}</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-mono tabular-nums">
                {selectedCompanyOption.uniqueAssets12m}{' '}
                {selectedCompanyOption.uniqueAssets12m === 1 ? 'asset' : 'assets'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-mono tabular-nums">
                {selectedCompanyOption.totalTasks12m} tasks across{' '}
                {selectedCompanyOption.activeMonthsCount}{' '}
                {selectedCompanyOption.activeMonthsCount === 1 ? 'month' : 'months'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-mono tabular-nums">
                {selectedCompanyOption.totalHours12m.toFixed(1)} hrs (12m)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedCompanyOption.contractor && (
              <button
                type="button"
                onClick={() => onOpenContractorPassport(selectedCompanyOption.contractor!)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Contractor Passport</span>
              </button>
            )}
            {selectedCompanyOption.kind !== 'unassigned' && onViewCompanyAssetsInRegister && (
              <button
                type="button"
                onClick={() => onViewCompanyAssetsInRegister(selectedCompanyOption.label)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <span>View in Register</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelectCompanyQuickFilter('All')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Show All Companies</span>
            </button>
          </div>
        </div>
      )}

      {/* Rolling 12-Month Calendar Selector Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Rolling 12 Months ({rollingSchedule[0]?.shortYearLabel} – {rollingSchedule[rollingSchedule.length - 1]?.shortYearLabel})
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {hasActiveFilters ? 'Filtered counts shown' : 'Scheduled tasks per month'}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12 gap-2">
          {filteredMonths.map((item) => {
            const isSelected = item.bucket.id === selectedMonthId;
            const yearTwoDigit = String(item.bucket.year).slice(-2);

            return (
              <button
                key={item.bucket.id}
                id={`ppm-month-tile-${item.bucket.id}`}
                type="button"
                onClick={() => setSelectedMonthId(item.bucket.id)}
                className={`group text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-700 dark:bg-blue-600 border-blue-700 dark:border-blue-500 text-white'
                    : item.bucket.isCurrentMonth
                    ? 'bg-blue-50/50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800 text-slate-900 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-blue-950/50'
                    : 'bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-semibold tracking-tight ${
                      isSelected
                        ? 'text-blue-100'
                        : item.bucket.isCurrentMonth
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.bucket.shortLabel} &apos;{yearTwoDigit}
                  </span>
                  {item.bucket.isCurrentMonth && (
                    <span
                      className={`text-[9px] font-semibold uppercase tracking-wider ${
                        isSelected ? 'text-blue-100' : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      Now
                    </span>
                  )}
                </div>

                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span
                    className={`text-lg font-bold font-mono tabular-nums leading-none ${
                      isSelected
                        ? 'text-white'
                        : item.taskCount === 0
                        ? 'text-slate-400 dark:text-slate-600'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {item.taskCount}
                  </span>
                  <span
                    className={`text-[10px] font-mono tabular-nums ${
                      isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.servicingCompaniesCount} {item.servicingCompaniesCount === 1 ? 'co' : 'cos'}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono tabular-nums">
                  {item.statutoryCount > 0 ? (
                    <span
                      className={
                        isSelected
                          ? 'text-rose-200 font-semibold'
                          : 'text-rose-600 dark:text-rose-400 font-semibold'
                      }
                    >
                      {item.statutoryCount} Stat
                    </span>
                  ) : (
                    <span className={isSelected ? 'text-blue-200' : 'text-slate-400 dark:text-slate-600'}>
                      0 Stat
                    </span>
                  )}
                  {item.majorAnnualCount > 0 && (
                    <span className={isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}>
                      {item.majorAnnualCount} Ann
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Month KPI Summary Strip (Flat Single-Elevation) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Scheduled Assets · {bucket.shortYearLabel}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {activeProjection.uniqueAssetsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {activeProjection.taskCount} {activeProjection.taskCount === 1 ? 'task' : 'tasks'}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeProjection.majorAnnualCount} major annual{' '}
            <span className="text-slate-300 dark:text-slate-700">·</span>{' '}
            {bucket.isCurrentMonth ? 'Current month' : 'Upcoming month'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Servicing Companies Attending
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {activeProjection.servicingCompaniesCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {activeProjection.servicingCompaniesCount === 1 ? 'company' : 'companies'}
            </span>
          </div>
          <div className="mt-1 text-xs">
            {activeProjection.unassignedCount > 0 ? (
              <span className="text-amber-700 dark:text-amber-400 font-medium">
                {activeProjection.unassignedCount} unassigned{' '}
                {activeProjection.unassignedCount === 1 ? 'asset needs' : 'assets need'} a contractor
              </span>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-400">
                All scheduled assets assigned
              </span>
            )}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Statutory Compliance Tasks
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                activeProjection.statutoryCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {activeProjection.statutoryCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {activeProjection.mandatoryCount} Mandatory
            </span>
          </div>
          <div className="mt-1 text-xs">
            {activeProjection.overdueCount > 0 ? (
              <span className="ppm-overdue-pulse inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 font-semibold font-mono tabular-nums">
                <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400 ppm-overdue-icon-pulse shrink-0" />
                <span>{activeProjection.overdueCount} currently overdue</span>
              </span>
            ) : (
              <span className="compliance-status-badge text-slate-500 dark:text-slate-400">
                No overdue assets in this selection
              </span>
            )}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated Engineer Workload
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {activeProjection.totalEstimatedHours.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">hrs</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {activeProjection.groups.length}{' '}
            {activeProjection.groups.length === 1 ? 'servicing group' : 'servicing groups'}
          </div>
        </div>
      </div>

      {/* Filter & Controls Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="ppm-schedule-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search asset code, description, contractor, location, SFG20..."
            className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by building"
            value={selectedBuilding}
            onChange={(e) => setSelectedBuilding(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 max-w-[180px]"
          >
            <option value="All">All Buildings</option>
            {buildingFilterOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by SFG20 tier"
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          >
            <option value="All">All SFG20 Tiers</option>
            <option value="Statutory">Statutory</option>
            <option value="Mandatory">Mandatory</option>
            <option value="Discretionary">Discretionary</option>
          </select>

          <button
            type="button"
            onClick={() => setMajorAnnualOnly((prev) => !prev)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              majorAnnualOnly
                ? 'bg-blue-700 border-blue-700 text-white'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Major Annual Only
          </button>

          {activeProjection.groups.length > 0 && (
            <button
              type="button"
              onClick={handleToggleAllGroups}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {allGroupsExpanded ? 'Collapse All' : 'Expand All'}
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Selected Month Section Title */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {bucket.fullLabel}
          </h3>
          {bucket.isCurrentMonth && (
            <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              · Current Month
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {activeProjection.groups.length}{' '}
            {activeProjection.groups.length === 1 ? 'servicing group' : 'servicing groups'} ·{' '}
            {activeProjection.taskCount}{' '}
            {activeProjection.taskCount === 1 ? 'scheduled task' : 'scheduled tasks'}
          </div>
          {onCompletePpmMonthBatch && activeProjection.uniqueAssetsCount > 0 && (
            <button
              id="ppm-complete-month-batch-btn"
              type="button"
              onClick={() => {
                const uniqueMap = new Map<string, AssetItem>();
                for (const g of activeProjection.groups) {
                  for (const e of g.entries) {
                    if (!uniqueMap.has(e.asset.id)) {
                      uniqueMap.set(e.asset.id, e.asset);
                    }
                  }
                }
                onCompletePpmMonthBatch(Array.from(uniqueMap.values()), bucket.fullLabel);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title={`Mark scheduled ${bucket.fullLabel} PPMs done in a batch`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Complete Month Batch ({activeProjection.uniqueAssetsCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Grouped Servicing Companies & Linked Assets */}
      {activeProjection.groups.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <CalendarRange className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            No scheduled PPM tasks in {bucket.fullLabel}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            {hasActiveFilters
              ? 'None of the assets scheduled for this month match your current filters.'
              : 'There are no active assets with preventative maintenance due in this calendar month.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
            {nextPopulatedMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonthId(nextPopulatedMonth.bucket.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <span>
                  Jump to {nextPopulatedMonth.bucket.fullLabel} ({nextPopulatedMonth.taskCount})
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {activeProjection.groups.map((group) => {
            const isCollapsed = Boolean(collapsedGroups[group.key]);
            const isCopied = copiedGroupKey === group.key;
            const mailtoHref = buildMonthlyContractorMailto(
              group,
              bucket.fullLabel,
              activeCompanyName
            );

            return (
              <section
                key={group.key}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                {/* Servicing Company Group Header */}
                <div className="px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/40">
                  <button
                    type="button"
                    onClick={() => handleToggleGroup(group.key)}
                    aria-expanded={!isCollapsed}
                    className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer group"
                  >
                    <span className="mt-0.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors shrink-0">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {group.kind === 'contractor' ? (
                          <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        ) : group.kind === 'in_house' ? (
                          <Wrench className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : group.kind === 'unassigned' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        ) : (
                          <Briefcase className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        )}

                        <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                          {group.displayName}
                        </h4>

                        {group.kind === 'in_house' && (
                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            · Internal Team
                          </span>
                        )}
                        {group.kind === 'unassigned' && (
                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                            · Assign Servicing Company
                          </span>
                        )}
                        {group.kind === 'unlisted_contractor' && (
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            · Not in Contractors Directory
                          </span>
                        )}
                      </div>

                      {/* Clean Single-Line Metadata Separated by Middle Dots */}
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{group.tradeCategory}</span>
                        {group.primaryContactName && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span>{group.primaryContactName}</span>
                          </>
                        )}
                        {(group.officePhone || group.emergencyPhone) && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-mono tabular-nums">
                              {group.officePhone || group.emergencyPhone}
                            </span>
                          </>
                        )}
                        {group.slaLevel && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span>{group.slaLevel}</span>
                          </>
                        )}
                        {group.buildings.length > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span>
                              {group.buildings.length === 1
                                ? group.buildings[0]
                                : `${group.buildings.length} buildings`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Metrics + Quick Actions */}
                  <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2 pl-7 xl:pl-0 shrink-0">
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 mr-1">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {group.taskCount} {group.taskCount === 1 ? 'asset' : 'assets'}
                      </span>
                      {group.statutoryCount > 0 && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-semibold text-rose-600 dark:text-rose-400">
                            {group.statutoryCount} Statutory
                          </span>
                        </>
                      )}
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span>{group.totalEstimatedHours.toFixed(1)}h</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {onCompletePpmGroup && group.uniqueAssetCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onCompletePpmGroup(group, bucket.fullLabel)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          title={`Mark ${group.displayName}'s ${bucket.fullLabel} PPMs done and advance next due dates`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete Group ({group.uniqueAssetCount})</span>
                        </button>
                      )}

                      {group.contractor && (
                        <button
                          type="button"
                          onClick={() => onOpenContractorPassport(group.contractor!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                          title={`Open ${group.displayName} Contractor Passport`}
                        >
                          <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          <span>Contractor Passport</span>
                        </button>
                      )}

                      {group.kind !== 'unassigned' && onViewCompanyAssetsInRegister && (
                        <button
                          type="button"
                          onClick={() => onViewCompanyAssetsInRegister(group.displayName)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                          title={`Filter Asset Register by ${group.displayName}`}
                        >
                          <span>Register</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyBrief(group, bucket.fullLabel)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          isCopied
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        title={`Copy formatted ${bucket.fullLabel} checklist for ${group.displayName}`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Copied Brief</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                            <span>Copy Brief</span>
                          </>
                        )}
                      </button>

                      <a
                        href={mailtoHref}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                        title={
                          group.email
                            ? `Draft monthly email brief to ${group.email}`
                            : 'Draft monthly email brief in your mail client'
                        }
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email Brief</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Linked Scheduled Assets Table */}
                {!isCollapsed && (
                  <div className="border-t border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Asset Code</th>
                          <th className="py-2.5 px-3">Asset &amp; Location</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">SFG20 Compliance</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Frequency &amp; Target</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Permit &amp; Est.</th>
                          <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                        {group.entries.map((entry) => {
                          const { asset, task, isOverdue } = entry;
                          const permit = (asset.permitRequired || task.permit_required || '').trim();
                          const hasPermit = Boolean(permit && permit.toLowerCase() !== 'none');
                          const estHours = Number(task.estimated_hours ?? asset.estimatedHours ?? 0) || 0;

                          return (
                            <tr
                              key={task.id}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              <td className="py-2.5 pl-4 pr-3 whitespace-nowrap align-top">
                                <button
                                  type="button"
                                  onClick={() => onOpenAssetPassport(asset)}
                                  className="font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer text-left"
                                >
                                  {asset.assetCode}
                                </button>
                              </td>

                              <td className="py-2.5 px-3 align-top min-w-[240px]">
                                <div className="font-medium text-slate-900 dark:text-slate-100 leading-snug">
                                  {asset.assetDescription}
                                  {task.is_major_annual && (
                                    <span className="ml-2 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                                      · Major Annual
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {[asset.building, asset.location].filter(Boolean).join(' · ') || 'Site-wide'}
                                  {asset.assetSystem ? ` · ${asset.assetSystem}` : ''}
                                </div>
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap align-top">
                                <div className="flex items-center gap-1.5">
                                  {asset.sfg20Tier === 'Statutory' && (
                                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                  )}
                                  <span
                                    className={`font-semibold ${
                                      asset.sfg20Tier === 'Statutory'
                                        ? 'text-rose-700 dark:text-rose-400'
                                        : asset.sfg20Tier === 'Mandatory'
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {asset.sfg20Tier}
                                  </span>
                                  {asset.sfg20Code && (
                                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                      · {asset.sfg20Code}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  BSRIA: {asset.bsriaRisk}
                                </div>
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap align-top">
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {task.task_frequency}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                                  <span>{formatDateUk(task.target_date)}</span>
                                  {isOverdue && (
                                    <span className="ppm-overdue-pulse inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800/80 font-sans text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                                      <AlertTriangle className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400 ppm-overdue-icon-pulse shrink-0" />
                                      <span>Overdue</span>
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap align-top">
                                <div
                                  className={
                                    hasPermit
                                      ? 'font-medium text-amber-700 dark:text-amber-400'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }
                                >
                                  {hasPermit ? permit : 'No permit'}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  <span>{estHours.toFixed(1)}h</span>
                                </div>
                              </td>

                              <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap align-top">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {onCompletePpmAsset && (
                                    <button
                                      type="button"
                                      onClick={() => onCompletePpmAsset(asset)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/80 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                                      title={`Mark PPM done for ${asset.assetCode} and advance next due date`}
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                      <span>Done</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onOpenAssetPassport(asset)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 rounded-md transition-colors cursor-pointer"
                                    title={`Open Asset Passport for ${asset.assetCode}`}
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    <span>Passport</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
});

MonthlyPpmScheduleView.displayName = 'MonthlyPpmScheduleView';
