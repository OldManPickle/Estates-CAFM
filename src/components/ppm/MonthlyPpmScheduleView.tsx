import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Columns3,
  Copy,
  FileSpreadsheet,
  Filter,
  GitBranch,
  Grid3X3,
  LayoutList,
  Mail,
  MoreHorizontal,
  PhoneCall,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  CalloutAssignmentType,
  CalloutPriority,
  CalloutRecord,
  ComplianceDocument,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  ExplicitAssetGroup,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  buildCalendarYearPpmSchedule,
  buildMonthlyContractorBriefText,
  buildMonthlyContractorMailto,
  buildRolling12MonthPpmSchedule,
  MonthlyContractorGroup,
  RollingMonthBucket,
} from '../../utils/monthlyPpmSchedule';
import {
  buildPpmEscalationBriefText,
  buildPpmEscalationDescription,
  buildPpmEscalationMailto,
  evaluateScheduledEntrySla,
} from '../../utils/ppmSlaUtils';
import {
  FilteredMonthProjection,
  formatDateUk,
  getTodayLocalIso,
  PpmScheduleViewMode,
  PpmTriageFilter,
} from './ppmScheduleTypes';
import { TwelveMonthWorkloadChart } from './TwelveMonthWorkloadChart';
import { PpmActionBoardView } from './PpmActionBoardView';
import { PpmCalendarGridView } from './PpmCalendarGridView';
import { PpmTwelveMonthMatrixView } from './PpmTwelveMonthMatrixView';
import { AssignedTeamBadge } from './AssignedTeamBadge';
import { PpmSlaIndicator } from './PpmSlaIndicator';
import { JobStatusStepper } from '../shared/JobStatusStepper';
import { EntityChip } from '../shared/EntityChip';
import { EntityCompletenessBadges } from '../shared/PaperworkCompletenessBadges';
import {
  VisualLifecyclePipeline,
  exportGenericPipelineCsv,
} from '../shared/VisualLifecyclePipeline';
import {
  PPM_PIPELINE_STAGES,
  buildPpmLifecyclePipeline,
  type PpmPipelineMeta,
} from '../../utils/siteWideVisualPipelines';
import type { AssetGroupRollupCard } from '../../utils/assetGrouping';

const PPM_VIEW_MODE_STORAGE_KEY = 'estates_cafm_ppm_schedule_view_mode_v2';

export interface PpmEscalationRequest {
  asset: AssetItem;
  defaultAssignmentType?: CalloutAssignmentType;
  priority: CalloutPriority;
  description: string;
}

interface MonthlyPpmScheduleViewProps {
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  contractors: ContractorSupplier[];
  purchaseOrders?: PurchaseOrderRecord[];
  documents?: ComplianceDocument[];
  siteVisits?: ContractorSiteVisitRecord[];
  callouts?: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  buildings: string[];
  activeCompanyName: string;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenGroupedAssets360?: (group: AssetGroupRollupCard) => void;
  onOpenPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onOpenAssetBreakdownAudit?: (asset: AssetItem) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenContractorPassport: (contractor: ContractorSupplier) => void;
  onViewCompanyAssetsInRegister?: (companyName: string) => void;
  onExportPpmSchedule?: () => void;
  onEscalatePpmAsset?: (request: PpmEscalationRequest) => void;
  onCompletePpmAsset?: (
    asset: AssetItem,
    defaultPerformedBy?: string,
    scheduledMonth?: string,
    groupLabel?: string,
    regimeId?: string
  ) => void;
  onCompletePpmGroup?: (
    group: MonthlyContractorGroup,
    monthLabel: string,
    monthId?: string
  ) => void;
  onCompletePpmMonthBatch?: (
    assets: AssetItem[],
    monthLabel: string,
    monthId?: string
  ) => void;
  initialViewMode?: PpmScheduleViewMode;
}

function projectMonths(
  rollingSchedule: RollingMonthBucket[],
  options: {
    searchQuery: string;
    selectedBuilding: string;
    selectedCompanyKey: string;
    selectedTier: string;
    triageFilter: PpmTriageFilter;
  }
): FilteredMonthProjection[] {
  const { searchQuery, selectedBuilding, selectedCompanyKey, selectedTier, triageFilter } = options;
  const q = searchQuery.trim().toLowerCase();

  const todayIso = getTodayLocalIso();

  return rollingSchedule.map((bucket) => {
    const filteredGroups: MonthlyContractorGroup[] = [];
    const uniqueAssetIds = new Set<string>();
    const completedAssetIds = new Set<string>();
    let taskCount = 0;
    let statutoryCount = 0;
    let mandatoryCount = 0;
    let discretionaryCount = 0;
    let majorAnnualCount = 0;
    let overdueCount = 0;
    let atRiskCount = 0;
    let statutoryBreachCount = 0;
    let totalEstimatedHours = 0;
    let unassignedCount = 0;

    for (const group of bucket.groups) {
      if (selectedCompanyKey !== 'All' && group.key !== selectedCompanyKey) {
        continue;
      }
      if (triageFilter === 'unassigned' && group.kind !== 'unassigned') {
        continue;
      }

      const matchedEntries = group.entries.filter((entry) => {
        const { asset, task, isOverdue } = entry;
        const sla = evaluateScheduledEntrySla(entry, todayIso);
        if (selectedBuilding !== 'All' && (asset.building || task.building) !== selectedBuilding) {
          return false;
        }
        if (selectedTier !== 'All' && asset.sfg20Tier !== selectedTier) {
          return false;
        }
        if (triageFilter === 'overdue' && !(isOverdue || sla.isBreached)) {
          return false;
        }
        if (triageFilter === 'at_risk' && !sla.isAtRisk) {
          return false;
        }
        if (triageFilter === 'statutory' && asset.sfg20Tier !== 'Statutory') {
          return false;
        }
        if (triageFilter === 'major_annual' && !task.is_major_annual) {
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
            asset.assignedTo,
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
      const groupCompletedAssetIds = new Set<string>();
      const groupBuildings = new Set<string>();
      let gStat = 0;
      let gMand = 0;
      let gDisc = 0;
      let gMajor = 0;
      let gOverdue = 0;
      let gAtRisk = 0;
      let gStatBreach = 0;
      let gHours = 0;

      for (const entry of matchedEntries) {
        const sla = evaluateScheduledEntrySla(entry, todayIso);
        groupAssetIds.add(entry.asset.id);
        uniqueAssetIds.add(entry.asset.id);
        if (entry.isCompletedForMonth) {
          groupCompletedAssetIds.add(entry.asset.id);
          completedAssetIds.add(entry.asset.id);
        }
        const b = (entry.asset.building || entry.task.building || '').trim();
        if (b) groupBuildings.add(b);
        if (entry.asset.sfg20Tier === 'Statutory') gStat += 1;
        else if (entry.asset.sfg20Tier === 'Mandatory') gMand += 1;
        else gDisc += 1;
        if (entry.task.is_major_annual) gMajor += 1;
        if (entry.isOverdue || sla.isBreached) gOverdue += 1;
        if (sla.isAtRisk) gAtRisk += 1;
        if (sla.isStatutoryBreach) gStatBreach += 1;
        gHours += Number(entry.task.estimated_hours ?? entry.asset.estimatedHours ?? 0) || 0;
      }

      const gUniqueCount = groupAssetIds.size;
      const gCompletedCount = groupCompletedAssetIds.size;
      const gRemainingCount = Math.max(0, gUniqueCount - gCompletedCount);

      filteredGroups.push({
        ...group,
        entries: matchedEntries,
        uniqueAssetCount: gUniqueCount,
        completedAssetCount: gCompletedCount,
        remainingAssetCount: gRemainingCount,
        isGroupComplete: gUniqueCount > 0 && gRemainingCount === 0,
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
      discretionaryCount += gDisc;
      majorAnnualCount += gMajor;
      overdueCount += gOverdue;
      atRiskCount += gAtRisk;
      statutoryBreachCount += gStatBreach;
      totalEstimatedHours += gHours;
      if (group.kind === 'unassigned') {
        unassignedCount += matchedEntries.length;
      }
    }

    const servicingCompaniesCount = filteredGroups.filter((g) => g.kind !== 'unassigned').length;
    const totalUniqueCount = uniqueAssetIds.size;
    const totalCompletedCount = completedAssetIds.size;

    return {
      bucket,
      groups: filteredGroups,
      taskCount,
      uniqueAssetsCount: totalUniqueCount,
      completedAssetsCount: totalCompletedCount,
      remainingAssetsCount: Math.max(0, totalUniqueCount - totalCompletedCount),
      servicingCompaniesCount,
      unassignedCount,
      statutoryCount,
      mandatoryCount,
      discretionaryCount,
      majorAnnualCount,
      overdueCount,
      atRiskCount,
      statutoryBreachCount,
      totalEstimatedHours: Math.round(totalEstimatedHours * 10) / 10,
    };
  });
}

export const MonthlyPpmScheduleView: React.FC<MonthlyPpmScheduleViewProps> = React.memo(({
  assets,
  ppmRegimes = [],
  explicitGroups = [],
  aliasRules = [],
  contractors,
  purchaseOrders = [],
  documents = [],
  siteVisits = [],
  callouts = [],
  reactiveJobs = [],
  buildings,
  activeCompanyName,
  onOpenAssetPassport,
  onOpenGroupedAssets360,
  onOpenPurchaseOrder,
  onOpenAssetBreakdownAudit,
  onOpenCalloutDetail,
  onOpenContractorPassport,
  onViewCompanyAssetsInRegister,
  onExportPpmSchedule,
  onEscalatePpmAsset,
  onCompletePpmAsset,
  onCompletePpmGroup,
  onCompletePpmMonthBatch,
  initialViewMode,
}) => {
  const todayIso = useMemo(() => getTodayLocalIso(), []);

  const ppmPipelineData = useMemo(
    () =>
      buildPpmLifecyclePipeline({
        assets,
        explicitGroups,
        aliasRules,
        contractors,
        purchaseOrders,
        documents,
        siteVisits,
      }),
    [assets, explicitGroups, aliasRules, contractors, purchaseOrders, documents, siteVisits]
  );

  // Index active (open) callouts & reactive jobs per asset so engineers spot already-escalated PPMs
  const openJobsByAssetKey = useMemo(() => {
    const map = new Map<string, { count: number; latestCallout?: CalloutRecord }>();
    const addKey = (rawKey: string | undefined, callout?: CalloutRecord) => {
      const k = (rawKey || '').trim().toLowerCase();
      if (!k) return;
      const existing = map.get(k);
      if (existing) {
        existing.count += 1;
        if (!existing.latestCallout && callout) existing.latestCallout = callout;
      } else {
        map.set(k, { count: 1, latestCallout: callout });
      }
    };

    const seenCalloutIds = new Set<string>();
    for (const c of callouts) {
      if (c.status === 'closed') continue;
      seenCalloutIds.add(c.id);
      addKey(c.assetId, c);
      if (c.assetCode && c.assetCode.toLowerCase() !== (c.assetId || '').toLowerCase()) {
        addKey(c.assetCode, c);
      }
    }

    for (const j of reactiveJobs) {
      if (j.status === 'completed') continue;
      if (j.id.startsWith('callout-') && seenCalloutIds.has(j.id.slice('callout-'.length))) {
        continue;
      }
      addKey(j.assetId);
      if (j.assetCode && j.assetCode.toLowerCase() !== (j.assetId || '').toLowerCase()) {
        addKey(j.assetCode);
      }
    }

    return map;
  }, [callouts, reactiveJobs]);

  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [scheduleHorizon, setScheduleHorizon] = useState<'calendar_year' | 'rolling_12m'>(
    'calendar_year'
  );

  // Full current calendar year (Jan–Dec) by default so users & prospects see the entire working year,
  // with instant switch to Rolling 12 Months ahead.
  const rollingSchedule = useMemo(
    () =>
      scheduleHorizon === 'calendar_year'
        ? buildCalendarYearPpmSchedule(assets, contractors, currentYear, new Date(), ppmRegimes)
        : buildRolling12MonthPpmSchedule(assets, contractors, new Date(), ppmRegimes),
    [assets, contractors, ppmRegimes, scheduleHorizon, currentYear]
  );

  const currentMonthId =
    rollingSchedule.find((m) => m.isCurrentMonth)?.id || rollingSchedule[0]?.id || '';
  const [selectedMonthId, setSelectedMonthId] = useState<string>(currentMonthId);

  // Switchable planning view mode (persisted locally)
  const [viewMode, setViewMode] = useState<PpmScheduleViewMode>(() => {
    if (initialViewMode) return initialViewMode;
    try {
      const saved = localStorage.getItem(PPM_VIEW_MODE_STORAGE_KEY);
      if (
        saved === 'pipeline' ||
        saved === 'action' ||
        saved === 'board' ||
        saved === 'calendar' ||
        saved === 'matrix'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'action';
  });

  React.useEffect(() => {
    if (initialViewMode) {
      setViewMode(initialViewMode);
    }
  }, [initialViewMode]);

  const handleChangeViewMode = (mode: PpmScheduleViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(PPM_VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  // Filter & triage states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState('All');
  const [selectedCompanyKey, setSelectedCompanyKey] = useState('All');
  const [selectedTier, setSelectedTier] = useState('All');
  const [triageFilter, setTriageFilter] = useState<PpmTriageFilter>('all');

  // Quick servicing company dropdown state
  const [isCompanyMenuOpen, setIsCompanyMenuOpen] = useState(false);
  const [companyMenuSearch, setCompanyMenuSearch] = useState('');
  const companyDropdownRef = useRef<HTMLDivElement>(null);
  const companySearchInputRef = useRef<HTMLInputElement>(null);

  // Collapsible contractor card state (all groups start collapsed by default) & overflow menu state
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [openGroupMenuKey, setOpenGroupMenuKey] = useState<string | null>(null);
  const [copiedGroupKey, setCopiedGroupKey] = useState<string | null>(null);

  // Close quick company dropdown on outside click / Escape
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

  // Close contractor card overflow menu on outside click / Escape
  useEffect(() => {
    if (!openGroupMenuKey) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-ppm-group-menu="true"]')) return;
      setOpenGroupMenuKey(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenGroupMenuKey(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openGroupMenuKey]);

  // Keep selectedMonthId valid if company changes or clock crosses a month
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

    if (companyKey !== 'All') {
      const option = companyFilterOptions.find((opt) => opt.key === companyKey);
      if (option && option.activeMonthIds.length > 0 && !option.activeMonthIds.includes(selectedMonthId)) {
        setSelectedMonthId(option.activeMonthIds[0]);
      }
    }
  };

  const handleDrillDownMatrixCell = (companyKey: string, monthId: string) => {
    setSelectedCompanyKey(companyKey);
    setSelectedMonthId(monthId);
    setExpandedGroups((prev) => ({ ...prev, [companyKey]: true }));
    handleChangeViewMode('board');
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
    triageFilter !== 'all';

  // Base projection without triage filter (powers live counts on the Triage Tabs)
  const baseMonths = useMemo(
    () =>
      projectMonths(rollingSchedule, {
        searchQuery,
        selectedBuilding,
        selectedCompanyKey,
        selectedTier,
        triageFilter: 'all',
      }),
    [rollingSchedule, searchQuery, selectedBuilding, selectedCompanyKey, selectedTier]
  );

  // Fully filtered projection across all 12 months (powers chart, KPI strip, board, calendar, matrix)
  const filteredMonths = useMemo(
    () =>
      triageFilter === 'all'
        ? baseMonths
        : projectMonths(rollingSchedule, {
            searchQuery,
            selectedBuilding,
            selectedCompanyKey,
            selectedTier,
            triageFilter,
          }),
    [baseMonths, rollingSchedule, searchQuery, selectedBuilding, selectedCompanyKey, selectedTier, triageFilter]
  );

  const activeBaseProjection = useMemo(
    () => baseMonths.find((m) => m.bucket.id === selectedMonthId) || baseMonths[0] || null,
    [baseMonths, selectedMonthId]
  );

  const activeProjection = useMemo(
    () =>
      filteredMonths.find((m) => m.bucket.id === selectedMonthId) ||
      filteredMonths[0] ||
      null,
    [filteredMonths, selectedMonthId]
  );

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
    if (!activeProjection || activeProjection.groups.length === 0) return false;
    return activeProjection.groups.every((g) => Boolean(expandedGroups[g.key]));
  }, [activeProjection, expandedGroups]);

  const handleToggleAllGroups = () => {
    if (!activeProjection) return;
    if (allGroupsExpanded) {
      setExpandedGroups({});
    } else {
      const next: Record<string, boolean> = {};
      for (const g of activeProjection.groups) {
        next[g.key] = true;
      }
      setExpandedGroups(next);
    }
  };

  const handleToggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedBuilding('All');
    setSelectedCompanyKey('All');
    setSelectedTier('All');
    setTriageFilter('all');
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

  const handleCopyEscalationBrief = async (
    group: MonthlyContractorGroup,
    alertEntries: Array<{ entry: MonthlyContractorGroup['entries'][number]; sla: ReturnType<typeof evaluateScheduledEntrySla> }>,
    monthLabel: string
  ) => {
    const text = buildPpmEscalationBriefText(group, alertEntries, monthLabel, activeCompanyName);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedGroupKey(group.key);
    window.setTimeout(() => {
      setCopiedGroupKey((current) => (current === group.key ? null : current));
    }, 2200);
  };

  if (!activeProjection || !activeBaseProjection) {
    return null;
  }

  const { bucket } = activeProjection;

  const triageTabs: Array<{
    id: PpmTriageFilter;
    label: string;
    count: number;
    tone: 'neutral' | 'danger' | 'rose' | 'amber' | 'blue';
  }> = [
    {
      id: 'all',
      label: 'All Scheduled',
      count: activeBaseProjection.taskCount,
      tone: 'neutral',
    },
    {
      id: 'overdue',
      label: 'Overdue',
      count: activeBaseProjection.overdueCount,
      tone: 'danger',
    },
    {
      id: 'at_risk',
      label: 'SLA At Risk',
      count: activeBaseProjection.atRiskCount,
      tone: 'amber',
    },
    {
      id: 'statutory',
      label: 'Statutory',
      count: activeBaseProjection.statutoryCount,
      tone: 'rose',
    },
    {
      id: 'unassigned',
      label: 'Unassigned',
      count: activeBaseProjection.unassignedCount,
      tone: 'amber',
    },
    {
      id: 'major_annual',
      label: 'Major Annual',
      count: activeBaseProjection.majorAnnualCount,
      tone: 'blue',
    },
  ];

  const handleCompleteMonthBatchClick = () => {
    if (!onCompletePpmMonthBatch) return;
    const uniqueMap = new Map<string, AssetItem>();
    for (const g of activeProjection.groups) {
      for (const e of g.entries) {
        if (!uniqueMap.has(e.asset.id)) {
          uniqueMap.set(e.asset.id, e.asset);
        }
      }
    }
    onCompletePpmMonthBatch(Array.from(uniqueMap.values()), bucket.fullLabel, bucket.id);
  };

  const handleCompleteOverdueBatchClick = () => {
    if (!onCompletePpmMonthBatch) return;
    const uniqueMap = new Map<string, AssetItem>();
    for (const g of activeBaseProjection.groups) {
      for (const e of g.entries) {
        const sla = evaluateScheduledEntrySla(e, todayIso);
        if (!e.isCompletedForMonth && (e.isOverdue || sla.isBreached) && !uniqueMap.has(e.asset.id)) {
          uniqueMap.set(e.asset.id, e.asset);
        }
      }
    }
    const overdueAssets = Array.from(uniqueMap.values());
    if (overdueAssets.length > 0) {
      onCompletePpmMonthBatch(overdueAssets, `Overdue ${bucket.fullLabel}`, bucket.id);
    }
  };

  return (
    <div id="monthly-ppm-schedule-view" className="space-y-4">
      {/* Top Operational Header — Current Month PPMs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">
            <CalendarRange className="w-3.5 h-3.5" />
            <span>{bucket.isCurrentMonth ? 'Current Month PPMs' : 'Selected Month PPMs'}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{bucket.fullLabel}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400">{activeCompanyName}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly PPM Schedule &amp; Servicing Companies
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Review {bucket.fullLabel} scheduled PPMs, triage urgent tasks, and coordinate contractor briefs or batch sign-offs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Calendar Year (Jan–Dec) vs Rolling 12 Months Switcher */}
          <div
            role="group"
            aria-label="PPM schedule year horizon"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          >
            <button
              id="ppm-horizon-calendar-year"
              type="button"
              onClick={() => setScheduleHorizon('calendar_year')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scheduleHorizon === 'calendar_year'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={`Show full ${currentYear} calendar year (Jan–Dec)`}
            >
              {currentYear} (Jan–Dec)
            </button>
            <button
              id="ppm-horizon-rolling-12m"
              type="button"
              onClick={() => setScheduleHorizon('rolling_12m')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scheduleHorizon === 'rolling_12m'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Show rolling 12 months ahead from today"
            >
              Rolling 12M
            </button>
          </div>

          {/* Quick Servicing Company Filter Dropdown */}
          <div className="relative" ref={companyDropdownRef}>
            <div className="flex items-center">
              <button
                id="ppm-quick-company-filter-btn"
                type="button"
                onClick={() => setIsCompanyMenuOpen((prev) => !prev)}
                aria-expanded={isCompanyMenuOpen}
                aria-haspopup="listbox"
                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCompanyOption
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-200 rounded-l-lg'
                    : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg'
                }`}
                title="Quick filter PPM schedule by servicing company"
              >
                <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="max-w-[190px] truncate">
                  {selectedCompanyOption
                    ? selectedCompanyOption.label
                    : `All Companies (${companyFilterOptions.length})`}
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Current Month</span>
            </button>
          )}
          {onExportPpmSchedule && (
            <button
              type="button"
              onClick={onExportPpmSchedule}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export 52-Wk Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* Focused Servicing Company Summary Strip */}
      {selectedCompanyOption && (
        <div
          id="ppm-focused-company-banner"
          className="bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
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
                {selectedCompanyOption.totalHours12m.toFixed(1)}h (12m)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedCompanyOption.contractor && (
              <button
                type="button"
                onClick={() => onOpenContractorPassport(selectedCompanyOption.contractor!)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Contractor Passport</span>
              </button>
            )}
            {selectedCompanyOption.kind !== 'unassigned' && onViewCompanyAssetsInRegister && (
              <button
                type="button"
                onClick={() => onViewCompanyAssetsInRegister(selectedCompanyOption.label)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View in Asset Register</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelectCompanyQuickFilter('All')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Show All Companies</span>
            </button>
          </div>
        </div>
      )}

      {/* 1. Quick Triage Bar + 3-Way View Switcher + Search/Building Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-3">
        {/* Row 1: Urgency Triage Tabs (left) + View Switcher (right) */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
          {/* Quick Triage Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Quick urgency triage"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-lg overflow-x-auto"
          >
            {triageTabs.map((tab) => {
              const isActive = triageFilter === tab.id;
              const countClass = isActive
                ? tab.tone === 'danger'
                  ? 'text-red-700 dark:text-red-400'
                  : tab.tone === 'rose'
                  ? 'text-rose-700 dark:text-rose-400'
                  : tab.tone === 'amber'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-blue-700 dark:text-blue-400'
                : tab.count > 0 && tab.tone === 'danger'
                ? 'text-red-600 dark:text-red-400'
                : tab.count > 0 && tab.tone === 'rose'
                ? 'text-rose-600 dark:text-rose-400'
                : tab.count > 0 && tab.tone === 'amber'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-400 dark:text-slate-500';

              return (
                <button
                  key={tab.id}
                  id={`ppm-triage-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTriageFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`font-mono tabular-nums text-[11px] font-bold ${countClass}`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 5-Way View Mode Switcher */}
          <div
            role="tablist"
            aria-label="Schedule display mode"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-lg self-start xl:self-auto shrink-0 flex-wrap"
          >
            <button
              id="ppm-view-mode-pipeline"
              type="button"
              role="tab"
              aria-selected={viewMode === 'pipeline'}
              onClick={() => handleChangeViewMode('pipeline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'pipeline'
                  ? 'bg-[#111827] dark:bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Visual Pipeline</span>
            </button>
            <button
              id="ppm-view-mode-action"
              type="button"
              role="tab"
              aria-selected={viewMode === 'action'}
              onClick={() => handleChangeViewMode('action')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'action'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Action Board</span>
            </button>
            <button
              id="ppm-view-mode-board"
              type="button"
              role="tab"
              aria-selected={viewMode === 'board'}
              onClick={() => handleChangeViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'board'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Contractor Board</span>
            </button>
            <button
              id="ppm-view-mode-calendar"
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              onClick={() => handleChangeViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'calendar'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar Grid</span>
            </button>
            <button
              id="ppm-view-mode-matrix"
              type="button"
              role="tab"
              aria-selected={viewMode === 'matrix'}
              onClick={() => handleChangeViewMode('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'matrix'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>12-Month Matrix</span>
            </button>
          </div>
        </div>

        {/* Row 2: Search, Building, SFG20 Tier & Batch Action */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2">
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

            {viewMode === 'board' && activeProjection.groups.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAllGroups}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {allGroupsExpanded ? 'Collapse All' : 'Expand All'}
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            {onCompletePpmMonthBatch && activeProjection.uniqueAssetsCount > 0 && viewMode !== 'matrix' && (
              <button
                id="ppm-complete-month-batch-btn"
                type="button"
                onClick={handleCompleteMonthBatchClick}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeProjection.remainingAssetsCount === 0
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
                title={
                  activeProjection.remainingAssetsCount === 0
                    ? `All ${activeProjection.uniqueAssetsCount} scheduled ${bucket.fullLabel} PPMs are complete — click to log an additional completion`
                    : `Mark ${activeProjection.remainingAssetsCount} remaining ${bucket.fullLabel} PPMs done in a batch`
                }
              >
                {activeProjection.remainingAssetsCount === 0 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Month Complete ({activeProjection.uniqueAssetsCount})</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Complete Month ({activeProjection.remainingAssetsCount})</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Conditional PPM SLA Alert & Escalation Strip (shown only when breaches or due-soon tasks exist) */}
      {(activeBaseProjection.overdueCount > 0 || activeBaseProjection.atRiskCount > 0) &&
        viewMode !== 'matrix' &&
        viewMode !== 'action' && (
          <div
            id="ppm-sla-alert-strip"
            className={`rounded-xl border px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              activeBaseProjection.overdueCount > 0
                ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/80'
                : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/80'
            }`}
          >
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-xs min-w-0">
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  activeBaseProjection.overdueCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold text-slate-900 dark:text-white">
                {bucket.shortYearLabel} PPM SLA Monitor
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              {activeBaseProjection.statutoryBreachCount > 0 && (
                <>
                  <span className="font-mono font-bold tabular-nums text-rose-700 dark:text-rose-400">
                    {activeBaseProjection.statutoryBreachCount} Statutory{' '}
                    {activeBaseProjection.statutoryBreachCount === 1 ? 'Breach' : 'Breaches'}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                </>
              )}
              {activeBaseProjection.overdueCount > 0 && (
                <span className="font-mono font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                  {activeBaseProjection.overdueCount} Overdue
                </span>
              )}
              {activeBaseProjection.overdueCount > 0 && activeBaseProjection.atRiskCount > 0 && (
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              )}
              {activeBaseProjection.atRiskCount > 0 && (
                <span className="font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                  {activeBaseProjection.atRiskCount} Approaching SLA
                </span>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-1.5 shrink-0">
              {activeBaseProjection.overdueCount > 0 && triageFilter !== 'overdue' && (
                <button
                  type="button"
                  onClick={() => setTriageFilter('overdue')}
                  className="px-2.5 py-1 text-xs font-semibold text-rose-800 dark:text-rose-300 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  View Overdue
                </button>
              )}
              {activeBaseProjection.atRiskCount > 0 && triageFilter !== 'at_risk' && (
                <button
                  type="button"
                  onClick={() => setTriageFilter('at_risk')}
                  className="px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  View At Risk
                </button>
              )}
              {activeBaseProjection.overdueCount > 0 && onCompletePpmMonthBatch && (
                <button
                  type="button"
                  onClick={handleCompleteOverdueBatchClick}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Sign Off Overdue ({activeBaseProjection.overdueCount})</span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* 4. Active View Canvas */}
      {viewMode === 'pipeline' ? (
        <VisualLifecyclePipeline<PpmPipelineMeta>
          id="ppm-visual-lifecycle-pipeline"
          title="SFG20 PPM Lifecycle Pipeline — Single & Grouped Assets"
          subtitle="Track every planned preventative maintenance task and grouped asset set across all 6 statutory, safety, certificate, and PO stages"
          tableHeading="All Planned Maintenance by Stage"
          columnLabels={{
            entity: 'PPM Schedule / Asset or Group',
            owner: 'Servicing Team',
            paperwork: 'Compliance & Gate',
            value: 'PO / Value',
          }}
          stageDefinitions={PPM_PIPELINE_STAGES}
          rows={ppmPipelineData.rows}
          filterTabs={ppmPipelineData.filterTabs}
          exportCsvFilename="ppm-visual-lifecycle-pipeline.csv"
          emptyTitle="No PPM schedules match this filter"
          emptyDescription="Try clearing the search or switching to All schedules."
          onRowAssetChipClick={(row) => {
            if (row.meta.kind === 'group' && row.meta.group && onOpenGroupedAssets360) {
              onOpenGroupedAssets360(row.meta.group);
            } else if (row.meta.asset) {
              onOpenAssetPassport(row.meta.asset);
            }
          }}
          onRowOwnerClick={(row) => {
            if (row.meta.contractor) {
              onOpenContractorPassport(row.meta.contractor);
            } else if (row.meta.asset) {
              onOpenAssetPassport(row.meta.asset);
            }
          }}
          onStageNodeClick={(row, node) => {
            if (node.stage === 6 && row.meta.po && onOpenPurchaseOrder) {
              onOpenPurchaseOrder(row.meta.po);
            } else if (node.stage === 2 && row.meta.contractor) {
              onOpenContractorPassport(row.meta.contractor);
            } else if (row.meta.kind === 'group' && row.meta.group && onOpenGroupedAssets360) {
              onOpenGroupedAssets360(row.meta.group);
            } else if (row.meta.asset) {
              onOpenAssetPassport(row.meta.asset);
            }
          }}
          onNextActionClick={(row) => {
            const actionId = row.nextAction.id;
            if (actionId === 'complete_group' && row.meta.group && onCompletePpmMonthBatch) {
              onCompletePpmMonthBatch(row.meta.group.memberAssets, row.title);
              return;
            }
            if (actionId === 'complete_ppm' && row.meta.asset && onCompletePpmAsset) {
              onCompletePpmAsset(row.meta.asset, row.meta.asset.assignedTo);
              return;
            }
            if (actionId === 'open_po' && row.meta.po && onOpenPurchaseOrder) {
              onOpenPurchaseOrder(row.meta.po);
              return;
            }
            if (row.meta.kind === 'group' && row.meta.group && onOpenGroupedAssets360) {
              onOpenGroupedAssets360(row.meta.group);
              return;
            }
            if (row.meta.asset) {
              onOpenAssetPassport(row.meta.asset);
            }
          }}
        />
      ) : viewMode === 'action' ? (
        <PpmActionBoardView
          projection={activeProjection}
          todayIso={todayIso}
          onOpenAssetPassport={onOpenAssetPassport}
          onCompletePpmAsset={onCompletePpmAsset}
        />
      ) : viewMode === 'matrix' ? (
        <PpmTwelveMonthMatrixView
          months={filteredMonths}
          selectedMonthId={selectedMonthId}
          selectedCompanyKey={selectedCompanyKey}
          onDrillDownCell={handleDrillDownMatrixCell}
          onFocusCompany={handleSelectCompanyQuickFilter}
          onSelectMonth={setSelectedMonthId}
        />
      ) : viewMode === 'calendar' ? (
        <PpmCalendarGridView
          projection={activeProjection}
          months={filteredMonths}
          onSelectMonth={setSelectedMonthId}
          onOpenAssetPassport={onOpenAssetPassport}
          onCompletePpmAsset={onCompletePpmAsset}
          onCompletePpmDayBatch={onCompletePpmMonthBatch}
          onEscalatePpmAsset={onEscalatePpmAsset}
        />
      ) : (
        /* CONTRACTOR BOARD VIEW */
        <div id="ppm-contractor-board-view" className="space-y-3">
          {/* Month Heading Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {bucket.fullLabel}
              </h3>
              {bucket.isCurrentMonth && (
                <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  · Current Month
                </span>
              )}
              {triageFilter !== 'all' && (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  · Showing {triageTabs.find((t) => t.id === triageFilter)?.label}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {activeProjection.groups.length}{' '}
              {activeProjection.groups.length === 1 ? 'servicing group' : 'servicing groups'} ·{' '}
              {activeProjection.taskCount}{' '}
              {activeProjection.taskCount === 1 ? 'scheduled task' : 'scheduled tasks'}
            </div>
          </div>

          {activeProjection.groups.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
              <CalendarRange className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                No scheduled PPM tasks in {bucket.fullLabel}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                {hasActiveFilters
                  ? 'None of the assets scheduled for this month match your current triage or filter selection.'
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
                const isCollapsed = !expandedGroups[group.key];
                const isCopied = copiedGroupKey === group.key;
                const isMenuOpen = openGroupMenuKey === group.key;
                const mailtoHref = buildMonthlyContractorMailto(
                  group,
                  bucket.fullLabel,
                  activeCompanyName
                );

                const statPct = group.taskCount > 0 ? (group.statutoryCount / group.taskCount) * 100 : 0;
                const mandPct = group.taskCount > 0 ? (group.mandatoryCount / group.taskCount) * 100 : 0;
                const discPct = Math.max(0, 100 - statPct - mandPct);
                const hoursSharePct =
                  activeProjection.totalEstimatedHours > 0
                    ? Math.round((group.totalEstimatedHours / activeProjection.totalEstimatedHours) * 100)
                    : 0;
                const groupAlertEntries = group.entries
                  .map((e) => ({ entry: e, sla: evaluateScheduledEntrySla(e, todayIso) }))
                  .filter((x) => !x.entry.isCompletedForMonth && x.sla.isEscalationCandidate);
                const groupAtRiskCount = groupAlertEntries.filter((x) => x.sla.isAtRisk).length;
                const escalationMailtoHref =
                  groupAlertEntries.length > 0
                    ? buildPpmEscalationMailto(group, groupAlertEntries, bucket.fullLabel, activeCompanyName)
                    : '';

                return (
                  <section
                    key={group.key}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
                  >
                    {/* Streamlined Contractor Header with Visual Compliance Split */}
                    <div
                      className={`px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/40 ${
                        isCollapsed ? 'rounded-xl' : 'rounded-t-xl'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleGroup(group.key)}
                        aria-expanded={!isCollapsed}
                        className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <span className="mt-1 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors shrink-0">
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
                                · In-House Team
                              </span>
                            )}
                            {group.kind === 'contractor' && (
                              <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                                · Assigned Contractor
                              </span>
                            )}
                            {group.kind === 'unassigned' && (
                              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                · Assign Servicing Company
                              </span>
                            )}
                            {group.kind === 'unlisted_contractor' && (
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                · Contractor (Not in Directory)
                              </span>
                            )}
                          </div>

                          {/* Clean Unboxed Metadata */}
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

                          {/* Visual Compliance Split & Workload Share Bar */}
                          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 max-w-xl">
                            <div
                              className="h-1.5 w-32 sm:w-44 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800 shrink-0"
                              title={`Statutory: ${group.statutoryCount} · Mandatory: ${group.mandatoryCount} · Discretionary: ${group.discretionaryCount}`}
                            >
                              {group.statutoryCount > 0 && (
                                <div className="h-full bg-rose-500" style={{ width: `${statPct}%` }} />
                              )}
                              {group.mandatoryCount > 0 && (
                                <div className="h-full bg-amber-500" style={{ width: `${mandPct}%` }} />
                              )}
                              {group.discretionaryCount > 0 && (
                                <div
                                  className="h-full bg-slate-400 dark:bg-slate-500"
                                  style={{ width: `${discPct}%` }}
                                />
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {group.taskCount} {group.taskCount === 1 ? 'task' : 'tasks'}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span
                                className={`font-semibold ${
                                  group.isGroupComplete
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : group.completedAssetCount > 0
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {group.isGroupComplete
                                  ? `All ${group.uniqueAssetCount} done`
                                  : `${group.completedAssetCount}/${group.uniqueAssetCount} done`}
                              </span>
                              {group.statutoryCount > 0 && (
                                <>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span className="font-semibold text-rose-700 dark:text-rose-400">
                                    {group.statutoryCount} Stat
                                  </span>
                                </>
                              )}
                              {group.overdueCount > 0 && (
                                <>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span className="inline-flex items-center gap-0.5 font-semibold text-red-700 dark:text-red-400">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>{group.overdueCount} Overdue</span>
                                  </span>
                                </>
                              )}
                              {groupAtRiskCount > 0 && (
                                <>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-400">
                                    <Clock className="w-3 h-3 shrink-0" />
                                    <span>{groupAtRiskCount} Due Soon</span>
                                  </span>
                                </>
                              )}
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span>
                                {group.totalEstimatedHours.toFixed(1)}h
                                {hoursSharePct > 0 ? ` (${hoursSharePct}%)` : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>

                      {/* Clean Action Hierarchy: 2 Primary Actions + Compact More Menu */}
                      <div className="flex flex-wrap items-center justify-end gap-1.5 pl-7 lg:pl-0 shrink-0">
                        {onCompletePpmGroup && group.uniqueAssetCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onCompletePpmGroup(group, bucket.fullLabel, bucket.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                              group.isGroupComplete
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-amber-600 hover:bg-amber-700'
                            }`}
                            title={
                              group.isGroupComplete
                                ? `All ${group.uniqueAssetCount} PPMs for ${group.displayName} in ${bucket.fullLabel} are done — click to review or record another sign-off`
                                : `Mark ${group.remainingAssetCount} remaining ${group.displayName} PPMs done for ${bucket.fullLabel}`
                            }
                          >
                            {group.isGroupComplete ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Group Complete</span>
                              </>
                            ) : (
                              <>
                                <Clock className="w-3.5 h-3.5" />
                                <span>
                                  {group.completedAssetCount > 0
                                    ? `Complete Group (${group.remainingAssetCount} left)`
                                    : `Complete Group (${group.uniqueAssetCount})`}
                                </span>
                              </>
                            )}
                          </button>
                        )}

                        <a
                          href={mailtoHref}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                          title={
                            group.email
                              ? `Draft monthly email brief to ${group.email}`
                              : 'Draft monthly email brief in your mail client'
                          }
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email Brief</span>
                        </a>

                        {/* Compact Secondary Actions Overflow Menu */}
                        <div className="relative" data-ppm-group-menu="true">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenGroupMenuKey((curr) => (curr === group.key ? null : group.key))
                            }
                            aria-expanded={isMenuOpen}
                            aria-haspopup="menu"
                            aria-label={`More actions for ${group.displayName}`}
                            className={`inline-flex items-center justify-center px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                              isCopied
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                            title="Copy brief, open contractor passport, or view in register"
                          >
                            {isCopied ? (
                              <span className="inline-flex items-center gap-1 px-0.5">
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Copied</span>
                              </span>
                            ) : (
                              <MoreHorizontal className="w-4 h-4" />
                            )}
                          </button>

                          {isMenuOpen && (
                            <div
                              role="menu"
                              className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 py-1 text-xs"
                            >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    handleCopyBrief(group, bucket.fullLabel);
                                    setOpenGroupMenuKey(null);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                                >
                                  <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                  <span>Copy Monthly Brief</span>
                                </button>

                                {groupAlertEntries.length > 0 && (
                                  <>
                                    <a
                                      href={escalationMailtoHref}
                                      role="menuitem"
                                      onClick={() => setOpenGroupMenuKey(null)}
                                      className="w-full text-left px-3 py-2 flex items-center gap-2 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold transition-colors"
                                    >
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Email SLA Escalation ({groupAlertEntries.length})</span>
                                    </a>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        void handleCopyEscalationBrief(
                                          group,
                                          groupAlertEntries,
                                          bucket.fullLabel
                                        );
                                        setOpenGroupMenuKey(null);
                                      }}
                                      className="w-full text-left px-3 py-2 flex items-center gap-2 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                                    >
                                      <Copy className="w-3.5 h-3.5 shrink-0" />
                                      <span>Copy SLA Escalation Brief</span>
                                    </button>
                                  </>
                                )}

                              {group.contractor && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    onOpenContractorPassport(group.contractor!);
                                    setOpenGroupMenuKey(null);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                                >
                                  <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                  <span>Contractor Passport</span>
                                </button>
                              )}

                              {group.kind !== 'unassigned' && onViewCompanyAssetsInRegister && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    onViewCompanyAssetsInRegister(group.displayName);
                                    setOpenGroupMenuKey(null);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                                >
                                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                  <span>View in Asset Register</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Linked Scheduled Assets Table */}
                    {!isCollapsed && (
                      <div className="border-t border-slate-200 dark:border-slate-800 overflow-x-auto rounded-b-xl">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Asset Code</th>
                              <th className="py-2.5 px-3">Asset &amp; Location</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">Assigned Contractor / Team</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">SFG20 Compliance</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">Frequency &amp; Target</th>
                              <th className="py-2.5 px-3 whitespace-nowrap">Permit &amp; Est.</th>
                              <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                            {group.entries.map((entry) => {
                              const { asset, task, isOverdue } = entry;
                              const sla = evaluateScheduledEntrySla(entry, todayIso);
                              const permit = (asset.permitRequired || task.permit_required || '').trim();
                              const hasPermit = Boolean(permit && permit.toLowerCase() !== 'none');
                              const estHours =
                                Number(task.estimated_hours ?? asset.estimatedHours ?? 0) || 0;
                              const openJobInfo =
                                openJobsByAssetKey.get(asset.id.toLowerCase()) ||
                                openJobsByAssetKey.get((asset.assetCode || '').toLowerCase());

                              return (
                                <tr
                                  key={task.id}
                                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                                >
                                  <td className="py-2.5 pl-4 pr-3 whitespace-nowrap align-top">
                                    <EntityChip
                                      type="asset"
                                      id={asset.id}
                                      label={asset.assetCode}
                                      size="xs"
                                      statusDot={asset.sfg20Tier === 'Statutory' ? 'sfg20_red' : undefined}
                                      onClick={() => onOpenAssetPassport(asset)}
                                    />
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
                                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                      {task.regime_name && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70">
                                          {task.checklist_template_id && (
                                            <ClipboardCheck className="w-3 h-3 shrink-0" />
                                          )}
                                          <span>{task.regime_name}</span>
                                        </span>
                                      )}
                                      {task.regime_id && (
                                        <EntityCompletenessBadges
                                          entityType="ppm"
                                          entityId={task.regime_id}
                                          compact
                                        />
                                      )}
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                      <span>
                                        {[asset.building, asset.location].filter(Boolean).join(' · ') ||
                                          'Site-wide'}
                                      </span>
                                      {asset.assetSystem && <span>· {asset.assetSystem}</span>}
                                      {openJobInfo && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (openJobInfo.latestCallout && onOpenCalloutDetail) {
                                                onOpenCalloutDetail(openJobInfo.latestCallout);
                                              } else if (onOpenAssetBreakdownAudit) {
                                                onOpenAssetBreakdownAudit(asset);
                                              } else {
                                                onOpenAssetPassport(asset);
                                              }
                                            }}
                                            className="font-semibold text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                                            title="Active reactive or contractor job already linked to this asset"
                                          >
                                            {openJobInfo.count} Open {openJobInfo.count === 1 ? 'Job' : 'Jobs'}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>

                                  <td className="py-2.5 px-3 whitespace-nowrap align-top">
                                    <AssignedTeamBadge
                                      assignedTo={asset.assignedTo}
                                      fallbackName={
                                        group.kind === 'unassigned' ? undefined : group.displayName
                                      }
                                      isInHouseGroup={group.kind === 'in_house'}
                                    />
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
                                      <span className="ml-1.5 font-mono tabular-nums text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                        · {formatDateUk(task.target_date)}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex items-center gap-2 flex-wrap">
                                      <JobStatusStepper
                                        status={
                                          entry.isCompletedForMonth
                                            ? 'completed'
                                            : bucket.isCurrentMonth || asset.assetStatus === 'Under Repair'
                                            ? 'in_progress'
                                            : 'scheduled'
                                        }
                                        jobType="ppm"
                                        isOverdue={!entry.isCompletedForMonth && (isOverdue || sla.isBreached)}
                                        statusHint={
                                          entry.isCompletedForMonth && entry.completedDateForMonth
                                            ? formatDateUk(entry.completedDateForMonth)
                                            : undefined
                                        }
                                        compact
                                      />
                                      <PpmSlaIndicator sla={sla} />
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
                                          onClick={() =>
                                            onCompletePpmAsset(
                                              asset,
                                              group.kind === 'unassigned' ? undefined : group.displayName,
                                              bucket.id,
                                              `${group.displayName} · ${bucket.fullLabel}`,
                                              task.regime_id
                                            )
                                          }
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                                            entry.isCompletedForMonth
                                              ? 'text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-600 dark:border-emerald-500'
                                              : 'text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border-amber-300 dark:border-amber-800'
                                          }`}
                                          title={
                                            entry.isCompletedForMonth
                                              ? `PPM completed${entry.completedDateForMonth ? ` on ${formatDateUk(entry.completedDateForMonth)}` : ''} — click to log another completion`
                                              : `Not yet done — click to mark PPM done for ${asset.assetCode}`
                                          }
                                        >
                                          {entry.isCompletedForMonth ? (
                                            <>
                                              <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                              <span>Done</span>
                                            </>
                                          ) : (
                                            <>
                                              <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                                              <span>Not Yet Done</span>
                                            </>
                                          )}
                                        </button>
                                      )}
                                      {onEscalatePpmAsset &&
                                        !entry.isCompletedForMonth &&
                                        sla.isEscalationCandidate && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onEscalatePpmAsset({
                                                asset,
                                                defaultAssignmentType:
                                                  group.kind === 'in_house' ? 'in_house' : 'contractor',
                                                priority: sla.recommendedPriority,
                                                description: buildPpmEscalationDescription({
                                                  asset,
                                                  frequency: task.task_frequency,
                                                  targetDate: task.target_date,
                                                  sla,
                                                  monthLabel: bucket.fullLabel,
                                                }),
                                              })
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                                            title={`Escalate ${asset.assetCode} (${sla.shortLabel}) to a reactive or contractor job`}
                                          >
                                            <PhoneCall className="w-3 h-3" />
                                            <span>Escalate</span>
                                          </button>
                                        )}
                                      <button
                                        type="button"
                                        onClick={() => onOpenAssetPassport(asset)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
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
      )}

      {/* Rolling 12-Month Planned Maintenance Overview (Bottom Section) */}
      <section
        id="ppm-rolling-12month-section"
        aria-label="Rolling 12-Month Planned Maintenance"
        className="pt-4 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400 mb-0.5">
            <CalendarRange className="w-3.5 h-3.5" />
            <span>Rolling 12-Month Planned Maintenance</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400">{activeCompanyName}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track compliance peaks across 12 months and click any month bar to switch the schedule above.
          </p>
        </div>

        {/* Interactive 12-Month Stacked Compliance Bar Chart */}
        <TwelveMonthWorkloadChart
          months={filteredMonths}
          selectedMonthId={selectedMonthId}
          onSelectMonth={setSelectedMonthId}
          hasActiveFilters={hasActiveFilters}
        />

        {/* Flat Single-Elevation Month KPI Strip */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-3.5 sm:p-4">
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

          <button
            type="button"
            onClick={() => {
              if (activeBaseProjection.unassignedCount > 0) {
                setTriageFilter((curr) => (curr === 'unassigned' ? 'all' : 'unassigned'));
              }
            }}
            className={`p-3.5 sm:p-4 text-left transition-colors ${
              activeBaseProjection.unassignedCount > 0
                ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer'
                : 'cursor-default'
            }`}
          >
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
          </button>

          <button
            type="button"
            onClick={() =>
              setTriageFilter((curr) =>
                activeBaseProjection.overdueCount > 0
                  ? curr === 'overdue'
                    ? 'all'
                    : 'overdue'
                  : curr === 'statutory'
                  ? 'all'
                  : 'statutory'
              )
            }
            className="p-3.5 sm:p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Statutory &amp; Overdue Exposure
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
                Statutory · {activeProjection.mandatoryCount} Mandatory
              </span>
            </div>
            <div className="mt-1 text-xs">
              {activeProjection.overdueCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold font-mono tabular-nums">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{activeProjection.overdueCount} overdue needing attention</span>
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  No overdue tasks in this view
                </span>
              )}
            </div>
          </button>

          <div className="p-3.5 sm:p-4">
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
      </section>
    </div>
  );
});

MonthlyPpmScheduleView.displayName = 'MonthlyPpmScheduleView';
