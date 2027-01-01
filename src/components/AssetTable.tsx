import React, { useState, useMemo } from 'react';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  AssetItem,
  AssetNameAliasRule,
  AssetRegisterGroupByMode,
  SFG20Tier,
  BSRIARisk,
  PPMFrequency,
  CalloutRecord,
  ComplianceDocument,
  ExplicitAssetGroup,
} from '../types';
import type { RelationalDataset } from '../utils/relationalGraph';
import {
  resolveGroupedAssetSets,
  suggestPotentialTypoAliases,
  type AssetGroupRollupCard,
} from '../utils/assetGrouping';
import { AssetGroupedCardsView } from './assets/AssetGroupedCardsView';
import { toNaturalLanguageSystem, getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { getSFG20Meaning, getSFG20Code, inferSFG20Frequency, getSFG20FrequencyExplanation } from '../utils/sfg20Codes';
import { buildAssetLookupIndex, findAssetForCallout } from '../utils/calloutAssetLink';
import { SystemIconAvatar, getSystemVisualMeta } from '../utils/visualSystemIcons';
import { AssetVisualCardGrid } from './AssetVisualCardGrid';
import { EntityChip } from './shared/EntityChip';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  AlignJustify,
  Copy, 
  Check, 
  CheckCircle2,
  GitBranch,
  GitMerge,
  Layers, 
  LayoutGrid,
  MapPin, 
  Rows3,
  Table2,
  Wrench,
  Trash2,
  AlertTriangle,
  Clock,
  X,
  CheckSquare,
  FileCheck2,
  Zap,
  Sparkles,
  QrCode,
  Plus,
  RotateCcw,
  Upload,
  PhoneCall,
  Briefcase,
  ShieldAlert,
  History
} from 'lucide-react';
import {
  VisualLifecyclePipeline,
  exportGenericPipelineCsv,
} from './shared/VisualLifecyclePipeline';
import {
  ASSET_LIFECYCLE_STAGES,
  buildAssetLifecyclePipeline,
  type AssetLifecycleMeta,
} from '../utils/siteWideVisualPipelines';

const TABLE_DENSITY_STORAGE_KEY = 'estates_cafm_asset_table_density_v1';
const ASSET_VIEW_MODE_STORAGE_KEY = 'estates_cafm_asset_view_mode_v1';
const ASSET_GROUP_BY_STORAGE_KEY = 'estates_cafm_asset_group_by_v1';
type TableDensity = 'comfortable' | 'compact';
export type AssetRegisterViewMode = 'pipeline' | 'cards' | 'table';

interface AssetTableProps {
  assets: AssetItem[];
  selectedIds: string[];
  callouts?: CalloutRecord[];
  onOpenCalloutModal?: (callout: CalloutRecord) => void;
  onOpenContractorByName?: (contractorName: string, contractorId?: string) => void;
  onOpenAssetMaintenanceLog?: (asset: AssetItem, callout?: CalloutRecord) => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onEditAsset: (asset: AssetItem) => void;
  onQuickUpdatePPM?: (id: string, frequency: PPMFrequency, nextDue: string) => void;
  onDeleteAsset?: (id: string) => void;
  onOpenBatchEdit?: () => void;
  onBatchDelete?: () => void;
  onClearSelection?: () => void;
  onAutoAssignSFG20?: (selectedIds: string[]) => void;
  onOpenQRSticker?: (asset: AssetItem) => void;
  onOpenBatchQRStickers?: (assets: AssetItem[]) => void;
  onOpenPassport?: (asset: AssetItem) => void;
  onOpenAsset360?: (asset: AssetItem) => void;
  onOpenGroupedAssets360?: () => void;
  onOpenNewAsset?: () => void;
  onOpenUpload?: () => void;
  onResetToDefault?: () => void;
  totalAssetsCount?: number;
  onCloneAssets?: (assetsToClone: AssetItem[]) => void;
  onCompletePpm?: (asset: AssetItem) => void;
  onCompleteSelectedPpms?: (selectedAssets: AssetItem[]) => void;
  onLogNewCallout?: (asset: AssetItem) => void;
  newlyCreatedAssetId?: string | null;
  bsriaRiskFilter?: BSRIARisk | '';
  onFilterBsriaRisk?: (risk: BSRIARisk | '') => void;
  allAssetsForRiskCounts?: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  tenantId?: string;
  relationalDataset?: Partial<RelationalDataset>;
  documents?: ComplianceDocument[];
  initialViewMode?: AssetRegisterViewMode;
  onOpenGroupIn360?: (group: AssetGroupRollupCard) => void;
  onInspectAssetGroup?: (group: AssetGroupRollupCard) => void;
  onExportGroupAuditBundle?: (group: AssetGroupRollupCard) => void;
  onPromoteVirtualGroup?: (group: AssetGroupRollupCard) => void;
  onOpenAliasMergeDrawer?: () => void;
  onOpenPoById?: (poId: string, poNumber: string) => void;
}

type SortField = 'assetCode' | 'assetDescription' | 'building' | 'assetSystem' | 'assignedTo' | 'sfg20Tier' | 'bsriaRisk' | 'nextDueDate' | 'assetQuantity';
type SortDirection = 'asc' | 'desc';

export const AssetTable: React.FC<AssetTableProps> = React.memo(({
  assets,
  selectedIds,
  callouts,
  onOpenCalloutModal,
  onOpenContractorByName,
  onOpenAssetMaintenanceLog,
  onToggleSelect,
  onToggleSelectAll,
  onEditAsset,
  onQuickUpdatePPM,
  onDeleteAsset,
  onOpenBatchEdit,
  onBatchDelete,
  onClearSelection,
  onAutoAssignSFG20,
  onOpenQRSticker,
  onOpenBatchQRStickers,
  onOpenPassport,
  onOpenAsset360,
  onOpenGroupedAssets360,
  onOpenNewAsset,
  onOpenUpload,
  onResetToDefault,
  totalAssetsCount,
  onCloneAssets,
  onCompletePpm,
  onCompleteSelectedPpms,
  onLogNewCallout,
  newlyCreatedAssetId,
  bsriaRiskFilter = '',
  onFilterBsriaRisk,
  allAssetsForRiskCounts,
  explicitGroups = [],
  aliasRules = [],
  tenantId,
  relationalDataset,
  documents = [],
  initialViewMode,
  onOpenGroupIn360,
  onInspectAssetGroup,
  onExportGroupAuditBundle,
  onPromoteVirtualGroup,
  onOpenAliasMergeDrawer,
  onOpenPoById,
}) => {
  const [sortField, setSortField] = useState<SortField>('sfg20Tier');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [assetToDelete, setAssetToDelete] = useState<AssetItem | null>(null);
  const [rowDensity, setRowDensity] = useState<TableDensity>(() => {
    try {
      const saved = localStorage.getItem(TABLE_DENSITY_STORAGE_KEY);
      if (saved === 'compact' || saved === 'comfortable') return saved;
    } catch {
      // ignore storage read errors
    }
    return 'comfortable';
  });
  const [assetViewMode, setAssetViewMode] = useState<AssetRegisterViewMode>(() => {
    if (initialViewMode) return initialViewMode;
    try {
      const saved = localStorage.getItem(ASSET_VIEW_MODE_STORAGE_KEY);
      if (saved === 'pipeline' || saved === 'cards' || saved === 'table') return saved;
    } catch {
      // ignore storage read errors
    }
    return 'cards';
  });

  React.useEffect(() => {
    if (initialViewMode) setAssetViewMode(initialViewMode);
  }, [initialViewMode]);

  const assetPipelineData = useMemo(
    () =>
      buildAssetLifecyclePipeline({
        assets,
        explicitGroups,
        aliasRules,
        purchaseOrders: relationalDataset?.purchaseOrders || [],
        documents,
        contractors: relationalDataset?.contractors || [],
      }),
    [assets, explicitGroups, aliasRules, relationalDataset, documents]
  );
  const [groupByMode, setGroupByMode] = useState<AssetRegisterGroupByMode>(() => {
    try {
      const saved = localStorage.getItem(ASSET_GROUP_BY_STORAGE_KEY);
      if (
        saved === 'none' ||
        saved === 'type_category' ||
        saved === 'same_name_site' ||
        saved === 'explicit_groups'
      ) {
        return saved;
      }
    } catch {
      // ignore storage read errors
    }
    return 'none';
  });
  const [selectedSystemCategory, setSelectedSystemCategory] = useState<string>('ALL');

  const handleSetGroupByMode = (mode: AssetRegisterGroupByMode) => {
    setGroupByMode(mode);
    try {
      localStorage.setItem(ASSET_GROUP_BY_STORAGE_KEY, mode);
    } catch {
      // ignore storage write errors
    }
  };

  const typoSuggestionsCount = useMemo(
    () => suggestPotentialTypoAliases(allAssetsForRiskCounts || assets, aliasRules, tenantId).length,
    [allAssetsForRiskCounts, assets, aliasRules, tenantId]
  );

  const groupedAssetCards = useMemo(() => {
    if (groupByMode === 'none') return [];
    const sourceAssets =
      groupByMode === 'explicit_groups' && allAssetsForRiskCounts
        ? allAssetsForRiskCounts
        : assets;
    return resolveGroupedAssetSets({
      mode: groupByMode,
      assets: sourceAssets,
      explicitGroups,
      aliasRules,
      dataset: relationalDataset,
      documents,
      tenantId,
    });
  }, [
    groupByMode,
    assets,
    allAssetsForRiskCounts,
    explicitGroups,
    aliasRules,
    relationalDataset,
    documents,
    tenantId,
  ]);

  const handleSetRowDensity = (density: TableDensity) => {
    setRowDensity(density);
    try {
      localStorage.setItem(TABLE_DENSITY_STORAGE_KEY, density);
    } catch {
      // ignore storage write errors
    }
  };

  const handleSetAssetViewMode = (mode: AssetRegisterViewMode) => {
    setAssetViewMode(mode);
    try {
      localStorage.setItem(ASSET_VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage write errors
    }
  };

  const cellPyClass = rowDensity === 'compact' ? 'py-1.5' : 'py-2.5';

  // Lock background window scrolling when deletion modal is open
  
  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Whenever a new asset is registered, immediately reset pagination to page 1 so it is displayed instantly
  React.useEffect(() => {
    if (newlyCreatedAssetId) {
      setCurrentPage(1);
    }
  }, [newlyCreatedAssetId]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Priority lookups
  const SFG20_PRIORITY: Record<SFG20Tier, number> = useMemo(() => ({ Statutory: 1, Mandatory: 2, Discretionary: 3 }), []);
  const BSRIA_PRIORITY: Record<BSRIARisk, number> = useMemo(() => ({ Critical: 1, High: 2, Medium: 3, Low: 4 }), []);

  // System category counts for visual Cards mode quick pills
  const systemCategoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of assets) {
      const cat = getSystemVisualMeta(item.assetSystem, item.assetDescription).shortCategory;
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
  }, [assets]);

  // Reset system category pill if the current filtered set no longer has it
  React.useEffect(() => {
    if (
      selectedSystemCategory !== 'ALL' &&
      !systemCategoryOptions.some((opt) => opt.category === selectedSystemCategory)
    ) {
      setSelectedSystemCategory('ALL');
    }
  }, [selectedSystemCategory, systemCategoryOptions]);

  // Live BSRIA risk counts for one-click header quick filter pills
  const bsriaCounts = useMemo(() => {
    const source = allAssetsForRiskCounts ?? assets;
    const counts: Record<BSRIARisk, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    for (const item of source) {
      if (item.bsriaRisk in counts) {
        counts[item.bsriaRisk] += 1;
      }
    }
    return {
      ...counts,
      all: source.length,
    };
  }, [allAssetsForRiskCounts, assets]);

  const isSortedCriticalFirst = sortField === 'bsriaRisk' && sortDirection === 'asc';

  const handleBsriaQuickPillClick = (risk: BSRIARisk | '') => {
    if (!onFilterBsriaRisk) {
      setSortField('bsriaRisk');
      setSortDirection('asc');
      setCurrentPage(1);
      return;
    }
    const nextRisk = risk !== '' && bsriaRiskFilter === risk ? '' : risk;
    onFilterBsriaRisk(nextRisk);
    setSortField('bsriaRisk');
    setSortDirection('asc');
    setCurrentPage(1);
  };

  const handleToggleCriticalRiskSort = () => {
    if (isSortedCriticalFirst) {
      setSortField('sfg20Tier');
      setSortDirection('asc');
    } else {
      setSortField('bsriaRisk');
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  // Memoized Sorting (with optional visual system category slice)
  const sortedAssets = useMemo(() => {
    const base =
      selectedSystemCategory === 'ALL'
        ? assets
        : assets.filter(
            (item) =>
              getSystemVisualMeta(item.assetSystem, item.assetDescription).shortCategory ===
              selectedSystemCategory
          );
    return [...base].sort((a, b) => {
      // Pin newly created asset to the top so it is immediately displayed and visible in the UI
      if (newlyCreatedAssetId) {
        if (a.id === newlyCreatedAssetId) return -1;
        if (b.id === newlyCreatedAssetId) return 1;
      }

      let aVal: any = a[sortField] || '';
      let bVal: any = b[sortField] || '';

      // Custom priority for SFG20
      if (sortField === 'sfg20Tier') {
        aVal = SFG20_PRIORITY[a.sfg20Tier] || 4;
        bVal = SFG20_PRIORITY[b.sfg20Tier] || 4;
      } else if (sortField === 'bsriaRisk') {
        aVal = BSRIA_PRIORITY[a.bsriaRisk] || 5;
        bVal = BSRIA_PRIORITY[b.bsriaRisk] || 5;
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [assets, selectedSystemCategory, newlyCreatedAssetId, sortField, sortDirection, SFG20_PRIORITY, BSRIA_PRIORITY]);

  const totalPages = Math.ceil(sortedAssets.length / pageSize) || 1;

  React.useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const paginatedAssets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedAssets.slice(start, start + pageSize);
  }, [sortedAssets, currentPage, pageSize]);

  // Fast O(1) Set lookup for selection
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  // Precompute date cutoffs once per mount instead of per row
  const { today, in30Days } = useMemo(() => {
    const now = Date.now();
    return {
      today: new Date(now).toISOString().split('T')[0],
      in30Days: new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    };
  }, []);

  // Precompute derived system & SFG20 metadata for visible page rows only
  const pageRowMeta = useMemo(() => {
    const map = new Map<
      string,
      {
        naturalSystem: string;
        systemCoverage: string;
        sfgCode: string;
        sfgMeaning: string;
        sfgRec: PPMFrequency;
        isAligned: boolean;
        sfgExplanation: string;
      }
    >();
    for (const asset of paginatedAssets) {
      const sfgCode = asset.sfg20Code || getSFG20Code(asset.assetSystem);
      const sfgRec = inferSFG20Frequency(
        asset.assetDescription,
        asset.assetSystem,
        asset.assetGroup,
        asset.sfg20Code,
        asset.sfg20Tier
      );
      map.set(asset.id, {
        naturalSystem: toNaturalLanguageSystem(asset.assetSystem),
        systemCoverage: getSystemCoverage(asset.assetSystem),
        sfgCode,
        sfgMeaning: getSFG20Meaning(asset.sfg20Code || asset.assetSystem),
        sfgRec,
        isAligned: asset.ppmFrequency === sfgRec,
        sfgExplanation: getSFG20FrequencyExplanation(sfgRec, asset.sfg20Code),
      });
    }
    return map;
  }, [paginatedAssets]);

  // Fast O(1) Map lookup for active/ongoing callouts AND total callout audit trail per asset
  const { activeCalloutMap, assetCalloutHistoryMap } = useMemo(() => {
    const activeMap = new Map<string, CalloutRecord>();
    const historyMap = new Map<string, CalloutRecord[]>();
    if (!callouts || callouts.length === 0) {
      return { activeCalloutMap: activeMap, assetCalloutHistoryMap: historyMap };
    }
    const assetIndex = buildAssetLookupIndex(assets);
    const sorted = [...callouts].sort(
      (a, b) => new Date(b.calloutDateTime).getTime() - new Date(a.calloutDateTime).getTime()
    );
    for (const c of sorted) {
      const resolvedAsset = findAssetForCallout(c, assetIndex, { allowFallback: true });
      const resolvedId = resolvedAsset?.id || c.assetId;
      const resolvedCodeNorm = (resolvedAsset?.assetCode || c.assetCode || '').trim().toLowerCase();

      if (c.status === 'active' || c.status === 'ongoing') {
        if (resolvedId && !activeMap.has(resolvedId)) activeMap.set(resolvedId, c);
        if (resolvedCodeNorm && !activeMap.has(resolvedCodeNorm)) activeMap.set(resolvedCodeNorm, c);
      }
      if (resolvedId) {
        const list = historyMap.get(resolvedId) || [];
        if (!list.some((existing) => existing.id === c.id)) {
          list.push(c);
          historyMap.set(resolvedId, list);
        }
      }
      if (resolvedCodeNorm) {
        const list = historyMap.get(resolvedCodeNorm) || [];
        if (!list.some((existing) => existing.id === c.id)) {
          list.push(c);
          historyMap.set(resolvedCodeNorm, list);
        }
      }
    }
    return { activeCalloutMap: activeMap, assetCalloutHistoryMap: historyMap };
  }, [callouts, assets]);

  const isAllSelected = paginatedAssets.length > 0 && paginatedAssets.every((a) => selectedIdSet.has(a.id));

  // SFG20 Badge UI Renderer (Refined Enterprise Typography)
  const renderSFG20Badge = (tier: SFG20Tier) => {
    switch (tier) {
      case 'Statutory':
        return (
          <span className="compliance-status-badge inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0" />
            <span>Statutory</span>
          </span>
        );
      case 'Mandatory':
        return (
          <span className="compliance-status-badge inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            <span>Mandatory</span>
          </span>
        );
      case 'Discretionary':
      default:
        return (
          <span className="compliance-status-badge inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
            <span>Discretionary</span>
          </span>
        );
    }
  };

  // BSRIA Risk Indicator (Calm semantic dot + crisp tabular score)
  const renderBSRIABadge = (risk: BSRIARisk, score?: number) => {
    const scoreText = score ? ` (${score})` : '';
    switch (risk) {
      case 'Critical':
        return (
          <span className="risk-score-indicator risk-score-critical inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50/90 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60 tabular-nums select-none whitespace-nowrap">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0" />
            <span>Critical{scoreText}</span>
          </span>
        );
      case 'High':
        return (
          <span className="risk-score-indicator risk-score-high inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50/90 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 tabular-nums select-none whitespace-nowrap">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            <span>High{scoreText}</span>
          </span>
        );
      case 'Medium':
        return (
          <span className="risk-score-indicator risk-score-medium inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums select-none whitespace-nowrap">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
            <span>Medium{scoreText}</span>
          </span>
        );
      case 'Low':
      default:
        return (
          <span className="risk-score-indicator risk-score-low inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums select-none whitespace-nowrap">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span>Low{scoreText}</span>
          </span>
        );
    }
  };

  // Due Date Status Indicator
  const renderDueDateBadge = (dueDate?: string) => {
    if (!dueDate) {
      return (
        <span className="compliance-status-badge inline-flex items-center text-xs font-mono text-slate-400 dark:text-slate-500">
          Unscheduled
        </span>
      );
    }

    const isOverdue = dueDate < today;
    const isDueSoon = dueDate >= today && dueDate <= in30Days;

    if (isOverdue) {
      return (
        <div
          className="ppm-overdue-pulse inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-rose-50 dark:bg-rose-950/55 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70"
          title="PPM Overdue - Action Required"
        >
          <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0 ppm-overdue-icon-pulse" />
          <span>{dueDate}</span>
          <span className="text-[10px] font-sans font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
            Overdue
          </span>
        </div>
      );
    }
    if (isDueSoon) {
      return (
        <div
          className="ppm-due-soon-pulse inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-amber-50/90 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/70"
          title="PPM Due within the next 30 days"
        >
          <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{dueDate}</span>
          <span className="text-[10px] font-sans font-semibold text-amber-800 dark:text-amber-300">
            ≤30d
          </span>
        </div>
      );
    }
    return (
      <span className="compliance-status-badge inline-flex items-center text-xs font-mono font-medium text-slate-700 dark:text-slate-300">
        {dueDate}
      </span>
    );
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-700 dark:text-blue-400 font-bold" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-700 dark:text-blue-400 font-bold" />
    );
  };

  return (
    <div className="cafm-surface-card rounded-xl overflow-hidden">

      {/* Asset Register Header — Visual System Pills (Cards) or BSRIA Risk Triage (Table) + Cards|Table Switcher */}
      <div className="px-4 py-3 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        {assetViewMode === 'cards' ? (
          <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter assets by system category">
            <button
              type="button"
              id="asset-cat-pill-all"
              onClick={() => {
                setSelectedSystemCategory('ALL');
                setCurrentPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                selectedSystemCategory === 'ALL'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <span>All Assets</span>
              <span className="tabular-nums opacity-75 font-mono text-[11px]">{assets.length}</span>
            </button>

            {systemCategoryOptions.slice(0, 7).map((opt) => {
              const active = selectedSystemCategory === opt.category;
              return (
                <button
                  key={opt.category}
                  type="button"
                  onClick={() => {
                    setSelectedSystemCategory(active ? 'ALL' : opt.category);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{opt.category}</span>
                  <span className="tabular-nums opacity-75 font-mono text-[11px]">{opt.count}</span>
                </button>
              );
            })}

            {bsriaRiskFilter !== '' && onFilterBsriaRisk && (
              <button
                type="button"
                onClick={() => onFilterBsriaRisk('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 cursor-pointer"
                title="Clear active BSRIA risk filter"
              >
                <span>Risk: {bsriaRiskFilter}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 mr-1">
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>BSRIA Risk Triage</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter assets by BSRIA risk">
              <button
                type="button"
                id="bsria-pill-all"
                onClick={() => handleBsriaQuickPillClick('')}
                className={`risk-score-indicator inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  bsriaRiskFilter === ''
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>All Risks</span>
                <span className="tabular-nums opacity-75 font-mono text-[11px]">{bsriaCounts.all}</span>
              </button>

              <button
                type="button"
                id="bsria-pill-critical"
                onClick={() => handleBsriaQuickPillClick('Critical')}
                className={`risk-score-indicator risk-score-critical inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  bsriaRiskFilter === 'Critical'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs ring-2 ring-rose-500/20'
                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800/80 hover:bg-rose-100 dark:hover:bg-rose-900/60'
                }`}
                title="One-click filter & sort to Critical BSRIA risk assets"
              >
                <span className={`risk-score-dot w-1.5 h-1.5 rounded-full ${bsriaRiskFilter === 'Critical' ? 'bg-white' : 'bg-rose-600 dark:bg-rose-400'}`} />
                <span>Critical</span>
                <span className="tabular-nums font-mono text-[11px]">{bsriaCounts.Critical}</span>
              </button>

              <button
                type="button"
                id="bsria-pill-high"
                onClick={() => handleBsriaQuickPillClick('High')}
                className={`risk-score-indicator risk-score-high inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  bsriaRiskFilter === 'High'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs ring-2 ring-amber-500/20'
                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/80 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                }`}
                title="Filter to High BSRIA risk assets"
              >
                <span className={`risk-score-dot w-1.5 h-1.5 rounded-full ${bsriaRiskFilter === 'High' ? 'bg-white' : 'bg-amber-500'}`} />
                <span>High</span>
                <span className="tabular-nums font-mono text-[11px]">{bsriaCounts.High}</span>
              </button>

              <button
                type="button"
                id="bsria-pill-medium"
                onClick={() => handleBsriaQuickPillClick('Medium')}
                className={`risk-score-indicator risk-score-medium inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  bsriaRiskFilter === 'Medium'
                    ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>Medium</span>
                <span className="tabular-nums font-mono text-[11px] opacity-80">{bsriaCounts.Medium}</span>
              </button>

              <button
                type="button"
                id="bsria-pill-low"
                onClick={() => handleBsriaQuickPillClick('Low')}
                className={`risk-score-indicator risk-score-low inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  bsriaRiskFilter === 'Low'
                    ? 'bg-slate-600 text-white border-slate-600 shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>Low</span>
                <span className="tabular-nums font-mono text-[11px] opacity-80">{bsriaCounts.Low}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onOpenGroupedAssets360 && (
            <button
              type="button"
              id="asset-register-open-360-btn"
              onClick={onOpenGroupedAssets360}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-[11px] font-semibold transition-colors cursor-pointer"
              title="Open Asset 360 & Grouped Plant Systems Overview"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Asset 360 &amp; Groups</span>
            </button>
          )}

          {/* Pipeline | Visual Cards | Table View Switcher */}
          <div
            role="group"
            aria-label="Asset register layout"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700"
          >
            <button
              type="button"
              id="asset-view-mode-pipeline-btn"
              onClick={() => handleSetAssetViewMode('pipeline')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                assetViewMode === 'pipeline'
                  ? 'bg-[#111827] dark:bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Visual Single & Grouped Asset Lifecycle Pipeline"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Pipeline</span>
            </button>
            <button
              type="button"
              id="asset-view-mode-cards-btn"
              onClick={() => handleSetAssetViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                assetViewMode === 'cards'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Visual plant card view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              id="asset-view-mode-table-btn"
              onClick={() => handleSetAssetViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                assetViewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Full compliance data table"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          {assetViewMode === 'table' && (
            <>
              {/* Row Density Switcher */}
              <div
                role="group"
                aria-label="Table row density"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700"
              >
                <button
                  type="button"
                  id="asset-density-comfortable-btn"
                  onClick={() => handleSetRowDensity('comfortable')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    rowDensity === 'comfortable'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Comfortable row spacing"
                >
                  <Rows3 className="w-3 h-3" />
                  <span className="hidden sm:inline">Comfortable</span>
                </button>
                <button
                  type="button"
                  id="asset-density-compact-btn"
                  onClick={() => handleSetRowDensity('compact')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    rowDensity === 'compact'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Compact high-density row spacing"
                >
                  <AlignJustify className="w-3 h-3" />
                  <span className="hidden sm:inline">Compact</span>
                </button>
              </div>

              <button
                type="button"
                id="btn-sort-critical-bsria-first"
                onClick={handleToggleCriticalRiskSort}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  isSortedCriticalFirst
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-300 hover:text-rose-700 dark:hover:text-rose-300'
                }`}
                title="Instantly sort register from Critical BSRIA risk down to Low"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{isSortedCriticalFirst ? 'Sorted: Critical First' : 'Sort: Critical First'}</span>
              </button>

              {bsriaRiskFilter !== '' && onFilterBsriaRisk && (
                <button
                  type="button"
                  onClick={() => onFilterBsriaRisk('')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear BSRIA risk filter"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Automatic Same-Name / Type / Explicit Grouping Toolbar */}
      <div
        id="asset-register-group-by-bar"
        className="px-4 sm:px-5 py-2.5 bg-white dark:bg-slate-900 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
            Group by:
          </span>
          <div
            role="radiogroup"
            aria-label="Asset grouping mode"
            className="inline-flex flex-wrap items-center p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700"
          >
            {(
              [
                { id: 'none' as const, label: 'None' },
                { id: 'same_name_site' as const, label: 'Same Name (Site-Scoped)' },
                { id: 'type_category' as const, label: 'Type / Category' },
                { id: 'explicit_groups' as const, label: 'Explicit Groups' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                id={`asset-groupby-${opt.id}-btn`}
                type="button"
                role="radio"
                aria-checked={groupByMode === opt.id}
                onClick={() => handleSetGroupByMode(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  groupByMode === opt.id
                    ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {groupByMode !== 'none' && (
            <span className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400">
              {groupedAssetCards.length} {groupedAssetCards.length === 1 ? 'group' : 'groups'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenAliasMergeDrawer && (
            <button
              id="asset-register-merge-aliases-btn"
              type="button"
              onClick={onOpenAliasMergeDrawer}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                typoSuggestionsCount > 0
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                  : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6]'
              }`}
              title="Merge spelling variants & typos into smart asset groups without changing serial records"
            >
              <GitMerge className="w-3.5 h-3.5" />
              <span>Merge Aliases</span>
              {typoSuggestionsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-600 text-white font-mono text-[10px]">
                  {typoSuggestionsCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
      
      {/* Selected Items Action Bar (Cohesive Dark Slate Executive Toolbar) */}
      {selectedIds.length > 0 && groupByMode === 'none' && (
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-4 sm:px-5 py-2.5 border-b border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-teal-600/20 border border-teal-500/40 text-teal-300 font-mono text-xs font-bold tabular-nums">
              {selectedIds.length}
            </span>
            <span className="text-xs font-semibold text-slate-100">
              {selectedIds.length === 1 ? 'Asset selected' : 'Assets selected'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {onCompleteSelectedPpms && (
              <button
                type="button"
                id="btn-bulk-complete-ppm"
                onClick={() => {
                  const selectedAssets = assets.filter((a) => selectedIds.includes(a.id));
                  onCompleteSelectedPpms(selectedAssets);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Mark PPM done for all selected assets and advance their next due dates"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark PPM Done</span>
              </button>
            )}

            {onOpenBatchQRStickers && (
              <button
                type="button"
                id="btn-bulk-qr-stickers"
                onClick={() => {
                  const selectedAssets = assets.filter((a) => selectedIds.includes(a.id));
                  onOpenBatchQRStickers(selectedAssets);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Generate & print QR Code stickers for all selected assets"
              >
                <QrCode className="w-3.5 h-3.5 text-slate-300" />
                <span>QR Stickers</span>
              </button>
            )}

            {onAutoAssignSFG20 && (
              <button
                type="button"
                onClick={() => onAutoAssignSFG20(selectedIds)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Assign SFG20 standard PPM frequencies to all selected assets"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Align SFG20</span>
              </button>
            )}

            {onCloneAssets && (
              <button
                type="button"
                id="btn-bulk-clone-assets"
                onClick={() => {
                  const selectedAssets = assets.filter((a) => selectedIds.includes(a.id));
                  onCloneAssets(selectedAssets);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Duplicate & clone selected assets simultaneously"
              >
                <Copy className="w-3.5 h-3.5 text-slate-300" />
                <span>Clone</span>
              </button>
            )}

            {onOpenBatchEdit && (
              <button
                type="button"
                onClick={onOpenBatchEdit}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-slate-300" />
                <span>Batch Edit</span>
              </button>
            )}

            {onBatchDelete && (
              <button
                type="button"
                onClick={onBatchDelete}
                className="px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:text-white bg-rose-950/70 hover:bg-rose-700 rounded-lg border border-rose-800/70 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}

            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="px-2 py-1.5 text-xs font-medium text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {assetViewMode === 'pipeline' ? (
        <div className="p-4">
          <VisualLifecyclePipeline<AssetLifecycleMeta>
            id="asset-lifecycle-visual-pipeline"
            title="Asset & Grouped Plant Lifecycle Pipeline — Single & Grouped Assets"
            subtitle="Visualise every grouped plant set and individual asset across commissioning, active SFG20 PPM, PO spend, lifespan watch, and replacement planning"
            tableHeading="All Grouped & Individual Assets by Lifecycle Stage"
            columnLabels={{
              entity: 'Asset / Grouped Plant Set',
              owner: 'Servicing Contractor / Team',
              paperwork: 'PPM & PO Cost Link',
              value: 'Lifetime PO Spend',
            }}
            stageDefinitions={ASSET_LIFECYCLE_STAGES}
            rows={assetPipelineData.rows}
            filterTabs={assetPipelineData.filterTabs}
            exportCsvFilename="asset-lifecycle-pipeline.csv"
            emptyTitle="No assets or plant groups match this filter"
            emptyDescription="Try clearing the search or switching back to All assets."
            onRowAssetChipClick={(row) => {
              if (row.meta.kind === 'group' && row.meta.group && onOpenGroupIn360) {
                onOpenGroupIn360(row.meta.group);
              } else if (row.meta.asset && onOpenAsset360) {
                onOpenAsset360(row.meta.asset);
              } else if (row.meta.asset && onOpenPassport) {
                onOpenPassport(row.meta.asset);
              }
            }}
            onRowOwnerClick={(row) => {
              if (row.meta.contractor && onOpenContractorByName) {
                onOpenContractorByName(row.meta.contractor.companyName, row.meta.contractor.id);
              }
            }}
            onStageNodeClick={(row) => {
              if (row.meta.kind === 'group' && row.meta.group && onOpenGroupIn360) {
                onOpenGroupIn360(row.meta.group);
              } else if (row.meta.asset && onOpenAsset360) {
                onOpenAsset360(row.meta.asset);
              }
            }}
            onNextActionClick={(row) => {
              const actionId = row.nextAction.id;
              if (actionId === 'complete_overdue') {
                if (row.meta.kind === 'group' && row.meta.group && onCompleteSelectedPpms) {
                  onCompleteSelectedPpms(row.meta.group.memberAssets);
                  return;
                }
                if (row.meta.asset && onCompletePpm) {
                  onCompletePpm(row.meta.asset);
                  return;
                }
              }
              if (row.meta.kind === 'group' && row.meta.group && onOpenGroupIn360) {
                onOpenGroupIn360(row.meta.group);
                return;
              }
              if (row.meta.asset && onOpenAsset360) {
                onOpenAsset360(row.meta.asset);
                return;
              }
              if (row.meta.asset && onOpenPassport) {
                onOpenPassport(row.meta.asset);
              }
            }}
          />
        </div>
      ) : groupByMode !== 'none' ? (
        <AssetGroupedCardsView
          groups={groupedAssetCards}
          onOpenGroup360={(grp) => {
            if (onOpenGroupIn360) {
              onOpenGroupIn360(grp);
            } else if (grp.memberAssets[0] && onOpenAsset360) {
              onOpenAsset360(grp.memberAssets[0]);
            }
          }}
          onInspectGroup={(grp) => {
            if (onInspectAssetGroup) {
              onInspectAssetGroup(grp);
            } else if (onCompleteSelectedPpms && grp.memberAssets.length > 0) {
              onCompleteSelectedPpms(grp.memberAssets);
            }
          }}
          onExportGroupAuditBundle={(grp) => {
            onExportGroupAuditBundle?.(grp);
          }}
          onPromoteToExplicitGroup={onPromoteVirtualGroup}
          onOpenSingleAsset360={onOpenAsset360}
          onOpenAssetPassport={onOpenPassport}
          onOpenPo={onOpenPoById}
        />
      ) : assetViewMode === 'cards' ? (
        <AssetVisualCardGrid
          assets={paginatedAssets}
          selectedIdSet={selectedIdSet}
          today={today}
          in30Days={in30Days}
          activeCalloutsByAssetId={activeCalloutMap}
          onToggleSelect={onToggleSelect}
          onOpenPassport={onOpenPassport}
          onOpenAsset360={onOpenAsset360}
          onEditAsset={onEditAsset}
          onCompletePpm={onCompletePpm}
          onOpenQRSticker={onOpenQRSticker}
          onOpenNewAsset={onOpenNewAsset}
          onOpenUpload={onOpenUpload}
        />
      ) : (
      /* Table Container */
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-800/95 sticky top-0 z-20 backdrop-blur-xs select-none">
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={onToggleSelectAll}
                  className="rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-blue-900 focus:ring-blue-600 cursor-pointer w-3.5 h-3.5"
                  title="Select all on this page"
                />
              </th>

              <th 
                onClick={() => handleSort('assetCode')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group"
              >
                <div className="flex items-center gap-1.5">
                  <span>Code</span>
                  {renderSortIcon('assetCode')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('assetDescription')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group min-w-[220px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Description</span>
                  {renderSortIcon('assetDescription')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('building')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group min-w-[170px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Building / Location</span>
                  {renderSortIcon('building')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('assetSystem')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group"
              >
                <div className="flex items-center gap-1.5">
                  <span>System</span>
                  {renderSortIcon('assetSystem')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('assignedTo')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group min-w-[160px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Assigned Contractor</span>
                  {renderSortIcon('assignedTo')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('sfg20Tier')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group text-center"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>SFG20 Tier</span>
                  {renderSortIcon('sfg20Tier')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('bsriaRisk')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group"
              >
                <div className="flex items-center gap-1.5">
                  <span>BSRIA Risk</span>
                  {renderSortIcon('bsriaRisk')}
                </div>
              </th>

              <th className="px-3 py-2.5 min-w-[120px]">
                <span>Frequency</span>
              </th>

              <th 
                onClick={() => handleSort('nextDueDate')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/60 transition-colors group min-w-[130px] text-right"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>Next Due</span>
                  {renderSortIcon('nextDueDate')}
                </div>
              </th>

              <th className="px-3 py-2.5 text-right">
                <span>Action</span>
              </th>
            </tr>
          </thead>

          <tbody
            key={`asset-tbody-${currentPage}-${pageSize}-${sortField}-${sortDirection}`}
            className="text-sm divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-slate-900"
          >
            {paginatedAssets.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-6 py-14 text-center">
                  <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                    <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-400 dark:text-slate-500">
                      <Layers className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="text-base font-black uppercase tracking-tight text-slate-800 dark:text-slate-100">
                        {totalAssetsCount === 0 || assets.length === 0 ? 'CAFM Asset Register is Empty' : 'No Assets Match Criteria'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                        {totalAssetsCount === 0 || assets.length === 0
                          ? 'All asset records, maintenance schedules, and assignments have been purged.'
                          : 'Try adjusting your search query, scope, or clear the active filter pills.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                      {onResetToDefault && (
                        <button
                          type="button"
                          id="empty-state-reset-btn"
                          onClick={onResetToDefault}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black tracking-wider text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors shadow-2xs uppercase cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-blue-900 dark:text-blue-400" />
                          <span>Reset to Baseline Default</span>
                        </button>
                      )}
                      {onOpenUpload && (
                        <button
                          type="button"
                          id="empty-state-upload-btn"
                          onClick={onOpenUpload}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black tracking-wider text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors shadow-2xs uppercase cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Import Spreadsheet</span>
                        </button>
                      )}
                      {onOpenNewAsset && (
                        <button
                          type="button"
                          id="empty-state-new-asset-btn"
                          onClick={onOpenNewAsset}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black tracking-wider text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs uppercase cursor-pointer"
                        >
                          <Plus className="w-4 h-4 stroke-[3]" />
                          <span>Register New Asset</span>
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedAssets.map((asset, index) => {
                const isSelected = selectedIdSet.has(asset.id);
                const isNewlyCreated = Boolean(newlyCreatedAssetId && asset.id === newlyCreatedAssetId);
                const isOddRow = index % 2 === 1;
                const normalizedCode = (asset.assetCode || '').trim().toLowerCase();
                const activeCallout =
                  activeCalloutMap.get(asset.id) ||
                  (normalizedCode ? activeCalloutMap.get(normalizedCode) : undefined);
                const assetCalloutHistory =
                  assetCalloutHistoryMap.get(asset.id) ||
                  (normalizedCode ? assetCalloutHistoryMap.get(normalizedCode) : undefined) ||
                  [];
                const meta = pageRowMeta.get(asset.id);
                const naturalSystem = meta?.naturalSystem ?? toNaturalLanguageSystem(asset.assetSystem);
                const systemCoverage = meta?.systemCoverage ?? getSystemCoverage(asset.assetSystem);
                const sfgCode = meta?.sfgCode ?? (asset.sfg20Code || getSFG20Code(asset.assetSystem));
                const sfgMeaning = meta?.sfgMeaning ?? getSFG20Meaning(asset.sfg20Code || asset.assetSystem);
                const sfgRec = meta?.sfgRec ?? inferSFG20Frequency(asset.assetDescription, asset.assetSystem, asset.assetGroup, asset.sfg20Code, asset.sfg20Tier);
                const isAligned = meta?.isAligned ?? (asset.ppmFrequency === sfgRec);
                const sfgExplanation = meta?.sfgExplanation ?? getSFG20FrequencyExplanation(sfgRec, asset.sfg20Code);
                const isRowOverdue = Boolean(asset.nextDueDate && asset.nextDueDate < today);
                const isRowDueSoon = Boolean(
                  asset.nextDueDate && asset.nextDueDate >= today && asset.nextDueDate <= in30Days
                );
                const leftStatusAccentClass = isNewlyCreated
                  ? 'border-l-4 border-l-emerald-600'
                  : isRowOverdue
                  ? 'border-l-[3px] border-l-rose-500'
                  : isRowDueSoon
                  ? 'border-l-[3px] border-l-amber-400'
                  : 'border-l-[3px] border-l-transparent';
                return (
                  <tr 
                    key={asset.id} 
                    id={`asset-row-${asset.id}`}
                    ref={isNewlyCreated ? (el) => { if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } : undefined}
                    onClick={() => onEditAsset(asset)}
                    className={`border-b border-slate-100 dark:border-slate-800/80 cursor-pointer group transition-colors duration-100 ${leftStatusAccentClass} ${
                      isNewlyCreated
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/50 hover:bg-emerald-100/90 dark:hover:bg-emerald-900/50 ring-2 ring-emerald-400 dark:ring-emerald-600 ring-inset shadow-xs'
                        : isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/50 hover:bg-blue-100/70 dark:hover:bg-blue-900/50'
                        : asset.isVirtualParent
                        ? isOddRow
                          ? 'bg-slate-100/80 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'bg-slate-50/75 dark:bg-slate-800/45 hover:bg-slate-100 dark:hover:bg-slate-800'
                        : isOddRow
                        ? 'bg-slate-50/50 dark:bg-slate-800/25 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50/90 dark:hover:bg-slate-800/70'
                    }`}
                    title="Click to open Asset Information & PPM Editor"
                  >
                    
                    {/* Checkbox */}
                    <td 
                      className={`px-3 ${cellPyClass} text-center`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(asset.id)}
                        className="rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-blue-900 focus:ring-blue-700 cursor-pointer w-3.5 h-3.5"
                      />
                    </td>

                    {/* Asset Code - Bold Blue */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap`}>
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-blue-900 dark:text-blue-400 text-xs sm:text-[13px] tabular-nums flex-wrap">
                        <span className="group-hover:underline">{asset.assetCode}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyToClipboard(asset.assetCode);
                          }}
                          className="text-slate-300 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-300 p-0.5 rounded transition-colors"
                          title="Copy Asset Code"
                        >
                          {copiedCode === asset.assetCode ? (
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>

                        {isNewlyCreated && (
                          <span 
                            id={`badge-newly-registered-${asset.id}`}
                            className="ml-1 px-1.5 py-0.5 rounded bg-emerald-700 text-white font-semibold text-[9px] uppercase tracking-wider inline-flex items-center gap-0.5 shadow-2xs"
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>New</span>
                          </span>
                        )}

                        {activeCallout && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenAssetMaintenanceLog) {
                                onOpenAssetMaintenanceLog(asset, activeCallout);
                              } else {
                                onOpenCalloutModal?.(activeCallout);
                              }
                            }}
                            className={`ml-1 px-1.5 py-0.5 rounded font-bold text-[9px] uppercase tracking-wider inline-flex items-center gap-1 shadow-2xs transition cursor-pointer ${
                              activeCallout.status === 'active'
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : 'bg-amber-500 hover:bg-amber-600 text-white'
                            }`}
                            title={`Open Maintenance History & Completion Log for ${activeCallout.referenceNumber} (${activeCallout.status}): ${activeCallout.defectDescription}`}
                          >
                            <PhoneCall className="w-2.5 h-2.5" />
                            <span>{activeCallout.status === 'active' ? 'Callout Active' : 'Defect Ongoing'}</span>
                          </button>
                        )}

                        {assetCalloutHistory.length > 0 && !activeCallout && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenAssetMaintenanceLog) {
                                onOpenAssetMaintenanceLog(asset, assetCalloutHistory[0]);
                              } else {
                                onOpenCalloutModal?.(assetCalloutHistory[0]);
                              }
                            }}
                            className="ml-1 px-1.5 py-0.5 rounded font-semibold text-[10px] inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-600 dark:text-slate-300 hover:text-blue-800 dark:hover:text-blue-200 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                            title={`View ${assetCalloutHistory.length} callout audit ${assetCalloutHistory.length === 1 ? 'record' : 'records'} in Asset Maintenance History & Completion Log`}
                          >
                            <History className="w-2.5 h-2.5" />
                            <span>
                              {assetCalloutHistory.length} {assetCalloutHistory.length === 1 ? 'Callout' : 'Callouts'}
                            </span>
                          </button>
                        )}
                      </div>
                      {rowDensity === 'comfortable' && (
                        <div className="text-[10px] font-mono font-medium text-slate-400 dark:text-slate-500 uppercase mt-0.5 tabular-nums">
                          QTY: {asset.assetQuantity}
                        </div>
                      )}
                    </td>

                    {/* Description & Group */}
                    <td className={`px-3 ${cellPyClass}`}>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm line-clamp-2 group-hover:text-blue-950 dark:group-hover:text-blue-300">
                        {asset.assetDescription}
                      </div>
                      
                      {rowDensity === 'comfortable' && (
                        <div className="flex items-center gap-1.5 mt-0.5 font-medium text-[11px]">
                          {asset.isVirtualParent ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800/70 uppercase tracking-wider" title="Virtual Parent Category">
                              <Layers className="w-2.5 h-2.5" />
                              {asset.assetGroup || 'PARENT GROUP'}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wider">
                              {asset.assetGroup || 'PHYSICAL'}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Building & Location */}
                    <td className={`px-3 ${cellPyClass}`}>
                      <div className="text-slate-700 dark:text-slate-200 font-semibold text-xs">
                        {isUnassignedBuilding(asset.building) ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 uppercase tracking-wider">
                            Unassigned
                          </span>
                        ) : (
                          <span className={asset.building === 'Estate Overheads' ? 'text-amber-700 dark:text-amber-400 font-bold italic' : ''}>
                            {asset.building}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                        <MapPin className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                        <span className="truncate max-w-[180px]">{asset.location || 'Location Not Specified'}</span>
                      </div>
                    </td>

                    {/* System & SFG20 Code with Crisp System Category Icon */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap`}>
                      <div className="flex items-center gap-2">
                        <SystemIconAvatar
                          assetSystem={asset.assetSystem}
                          assetDescription={asset.assetDescription}
                          size={rowDensity === 'compact' ? 'xs' : 'sm'}
                          title={`${naturalSystem} — Covers: ${systemCoverage}`}
                        />
                        <div className="min-w-0">
                          <div
                            className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate max-w-[165px]"
                            title={`${naturalSystem} — Covers: ${systemCoverage}`}
                          >
                            {naturalSystem}
                          </div>
                          <div
                            className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1"
                            title={`SFG20 Code: ${sfgCode} — ${sfgMeaning}`}
                          >
                            <span className="font-semibold text-slate-600 dark:text-slate-300">
                              {sfgCode}
                            </span>
                            <span className="text-slate-400 dark:text-slate-500 truncate max-w-[130px]">
                              · {sfgMeaning}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Assigned Contractor */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap min-w-[160px]`}>
                      {asset.assignedTo && asset.assignedTo.trim() !== '' && asset.assignedTo.toLowerCase() !== 'unassigned' ? (
                        asset.assignedTo.toLowerCase() === 'in-house estates' ? (
                          <div
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium max-w-[210px] truncate border bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-700"
                            title={`Assigned Team: ${asset.assignedTo}`}
                          >
                            <Briefcase className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                            <span className="truncate">{asset.assignedTo}</span>
                          </div>
                        ) : (
                          <EntityChip
                            type="contractor"
                            id={asset.contractorId || asset.assignedTo}
                            label={asset.assignedTo}
                            size="xs"
                            maxWidthClass="max-w-[210px]"
                            onClick={
                              onOpenContractorByName
                                ? () => onOpenContractorByName(asset.assignedTo!, asset.contractorId)
                                : undefined
                            }
                          />
                        )
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 italic">
                          Unassigned
                        </span>
                      )}
                    </td>

                    {/* SFG20 Tier */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap text-center`}>
                      {renderSFG20Badge(asset.sfg20Tier)}
                    </td>

                    {/* BSRIA Risk */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap`}>
                      {renderBSRIABadge(asset.bsriaRisk, asset.bsriaScore)}
                    </td>

                    {/* PPM Frequency */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap`}>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                            {asset.ppmFrequency}
                          </span>
                          {isAligned ? (
                            <span 
                              className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 uppercase tracking-tight"
                              title={`SFG20 Standard Guideline: ${sfgExplanation}`}
                            >
                              SFG20 ✓
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onQuickUpdatePPM) {
                                  onQuickUpdatePPM(asset.id, sfgRec, asset.nextDueDate || '');
                                }
                              }}
                              className="compliance-status-badge inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950/70 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 uppercase tracking-tight cursor-pointer"
                              title={`SFG20 Standard recommends ${sfgRec}. Click to align (${sfgExplanation})`}
                            >
                              <Zap className="w-2.5 h-2.5 fill-amber-700 dark:fill-amber-400" />
                              <span>SFG20: {sfgRec}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Next Due Date */}
                    <td className={`px-3 ${cellPyClass} whitespace-nowrap text-right`}>
                      {renderDueDateBadge(asset.nextDueDate)}
                    </td>

                    {/* Actions */}
                    <td 
                      className={`px-3 ${cellPyClass} whitespace-nowrap text-right`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          id={`qr-asset-${asset.id}`}
                          type="button"
                          onClick={() => {
                            if (onOpenQRSticker) {
                              onOpenQRSticker(asset);
                            } else if (onOpenPassport) {
                              onOpenPassport(asset);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded border border-teal-200 dark:border-teal-800/80 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                          title={`Generate Branded Fault-Reporting QR Sticker for ${asset.assetCode}`}
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span className="hidden xl:inline">Generate QR</span>
                        </button>

                        <button
                          id={`pdf-asset-${asset.id}`}
                          onClick={async () => {
                            const { generateSingleAssetPdf } = await import('../utils/pdfGenerator');
                            generateSingleAssetPdf(asset);
                          }}
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
                          title={`Download Compliance PDF Passport for ${asset.assetCode}`}
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                        </button>

                        {onCompletePpm && (
                          <button
                            id={`complete-ppm-asset-${asset.id}`}
                            type="button"
                            onClick={() => onCompletePpm(asset)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded border border-emerald-200 dark:border-emerald-800/80 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                            title={`Mark PPM done for ${asset.assetCode} and move next due date`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Done</span>
                          </button>
                        )}

                        {onLogNewCallout && (
                          <button
                            id={`log-callout-asset-${asset.id}`}
                            type="button"
                            onClick={() => onLogNewCallout(asset)}
                            className="p-1.5 text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded border border-rose-200 dark:border-rose-800/80 transition-colors shadow-2xs cursor-pointer"
                            title={`Log contractor callout linked to ${asset.assetCode}`}
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {onOpenAsset360 && (
                          <button
                            id={`asset-360-btn-${asset.id}`}
                            type="button"
                            onClick={() => onOpenAsset360(asset)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#111827] dark:text-slate-100 bg-[#F3F4F6] dark:bg-slate-800 hover:bg-[#E5E7EB] dark:hover:bg-slate-700 rounded border border-[#E5E7EB] dark:border-slate-700 transition-colors cursor-pointer"
                            title={`Open Asset 360 overview for ${asset.assetCode}`}
                          >
                            <Layers className="w-3 h-3 text-[#6B7280] dark:text-slate-400" />
                            <span>360°</span>
                          </button>
                        )}

                        <button
                          id={`edit-asset-${asset.id}`}
                          onClick={() => onEditAsset(asset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-blue-900 dark:hover:text-blue-300 rounded border border-slate-300 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
                          title="Edit Asset Details & PPM"
                        >
                          <Wrench className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                          <span>Edit</span>
                        </button>

                        {onCloneAssets && (
                          <button
                            id={`clone-asset-btn-${asset.id}`}
                            onClick={() => onCloneAssets([asset])}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
                            title={`Clone & duplicate ${asset.assetCode}`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {onDeleteAsset && (
                          <button
                            id={`delete-asset-btn-${asset.id}`}
                            onClick={() => setAssetToDelete(asset)}
                            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded border border-transparent hover:border-red-200 dark:hover:border-red-800 transition-colors cursor-pointer"
                            title={`Delete asset ${asset.assetCode}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {/* Pagination Footer */}
      {groupByMode === 'none' && assetViewMode !== 'pipeline' && (
      <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="tabular-nums">
            Showing <strong className="text-slate-900 dark:text-slate-100 font-semibold">{sortedAssets.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong> to <strong className="text-slate-900 dark:text-slate-100 font-semibold">{Math.min(currentPage * pageSize, sortedAssets.length)}</strong> of <strong className="text-slate-900 dark:text-slate-100 font-semibold">{sortedAssets.length}</strong> assets
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Per page:</span>
            <select
              id="select-page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-700 cursor-pointer"
            >
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={250}>250</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md font-semibold text-xs text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
          >
            Previous
          </button>
          
          <span className="px-2 text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            Page {currentPage} of {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md font-semibold text-xs text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
          >
            Next
          </button>
        </div>
      </div>
      )}

      {/* Asset Deletion Confirmation Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(assetToDelete)}
        onClose={() => setAssetToDelete(null)}
        size="md"
        ariaLabel="Delete Asset Confirmation"
      >
        {assetToDelete && (
          <>
            <header className="bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-semibold text-rose-400">
                    PERMANENT REMOVAL
                  </div>
                  <h3 className="text-base font-bold text-white tracking-tight leading-snug">
                    Delete Asset Confirmation
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssetToDelete(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label="Close"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <p className="text-xs text-slate-700 dark:text-slate-300 font-bold leading-relaxed">
                Are you sure you want to permanently remove this asset from the Estates CAFM Register?
              </p>

              <div className="bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg p-3.5 text-xs space-y-1.5 font-bold">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">Asset Code:</span>
                  <span className="font-mono text-blue-900 dark:text-blue-400 font-black">{assetToDelete.assetCode}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">Description:</span>
                  <span className="text-slate-900 dark:text-slate-100 text-right">{assetToDelete.assetDescription}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">Location:</span>
                  <span className="text-slate-700 dark:text-slate-300">{assetToDelete.building} • {assetToDelete.location}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">System:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-semibold">{toNaturalLanguageSystem(assetToDelete.assetSystem)}</span>
                </div>
              </div>

              <p className="text-[11px] text-red-600 dark:text-red-400 font-medium italic">
                All associated maintenance logs and compliance records for this asset will also be removed.
              </p>
            </div>

            <footer className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setAssetToDelete(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition-colors uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-confirm-row-delete"
                onClick={() => {
                  if (onDeleteAsset) {
                    onDeleteAsset(assetToDelete.id);
                  }
                  setAssetToDelete(null);
                }}
                className="px-4 py-2 text-xs font-black text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Asset</span>
              </button>
            </footer>
          </>
        )}
      </SlideOverDrawer>

    </div>
  );
});

AssetTable.displayName = 'AssetTable';
