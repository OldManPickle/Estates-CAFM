import React, { useState, useMemo } from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { AssetItem, SFG20Tier, BSRIARisk, PPMFrequency, CalloutRecord } from '../types';
import { toNaturalLanguageSystem, getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { getSFG20Meaning, getSFG20Code, inferSFG20Frequency, getSFG20FrequencyExplanation } from '../utils/sfg20Codes';
import { generateSingleAssetPdf } from '../utils/pdfGenerator';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Copy, 
  Check, 
  Layers, 
  User, 
  MapPin, 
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
  Printer,
  Plus,
  RotateCcw,
  Upload,
  PhoneCall,
  Briefcase
} from 'lucide-react';

interface AssetTableProps {
  assets: AssetItem[];
  selectedIds: string[];
  callouts?: CalloutRecord[];
  onOpenCalloutModal?: (callout: CalloutRecord) => void;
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
  onOpenNewAsset?: () => void;
  onOpenUpload?: () => void;
  onResetToDefault?: () => void;
  totalAssetsCount?: number;
  onCloneAssets?: (assetsToClone: AssetItem[]) => void;
  newlyCreatedAssetId?: string | null;
}

type SortField = 'assetCode' | 'assetDescription' | 'building' | 'assetSystem' | 'assignedTo' | 'sfg20Tier' | 'bsriaRisk' | 'nextDueDate' | 'assetQuantity';
type SortDirection = 'asc' | 'desc';

export const AssetTable: React.FC<AssetTableProps> = ({
  assets,
  selectedIds,
  callouts,
  onOpenCalloutModal,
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
  onOpenNewAsset,
  onOpenUpload,
  onResetToDefault,
  totalAssetsCount,
  onCloneAssets,
  newlyCreatedAssetId,
}) => {
  const [sortField, setSortField] = useState<SortField>('sfg20Tier');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [assetToDelete, setAssetToDelete] = useState<AssetItem | null>(null);

  // Lock background window scrolling when deletion modal is open
  useBodyScrollLock(Boolean(assetToDelete));
  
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

  // Memoized Sorting
  const sortedAssets = useMemo(() => {
    return [...assets].sort((a, b) => {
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
  }, [assets, newlyCreatedAssetId, sortField, sortDirection, SFG20_PRIORITY, BSRIA_PRIORITY]);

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

  // Fast O(1) Map lookup for active/ongoing callouts by assetId and assetCode
  const activeCalloutMap = useMemo(() => {
    const map = new Map<string, CalloutRecord>();
    if (!callouts || callouts.length === 0) return map;
    for (const c of callouts) {
      if (c.status === 'active' || c.status === 'ongoing') {
        if (c.assetId) map.set(c.assetId, c);
        if (c.assetCode) map.set(c.assetCode, c);
      }
    }
    return map;
  }, [callouts]);

  const isAllSelected = paginatedAssets.length > 0 && paginatedAssets.every((a) => selectedIdSet.has(a.id));

  // SFG20 Badge UI Renderer (Refined Enterprise Typography)
  const renderSFG20Badge = (tier: SFG20Tier) => {
    switch (tier) {
      case 'Statutory':
        return (
          <span className="px-2 py-0.5 bg-rose-50 text-rose-800 rounded text-[11px] font-semibold tracking-tight inline-block border border-rose-200">
            Statutory
          </span>
        );
      case 'Mandatory':
        return (
          <span className="px-2 py-0.5 bg-amber-50 text-amber-800 rounded text-[11px] font-semibold tracking-tight inline-block border border-amber-200">
            Mandatory
          </span>
        );
      case 'Discretionary':
      default:
        return (
          <span className="px-2 py-0.5 bg-blue-50 text-blue-800 rounded text-[11px] font-medium tracking-tight inline-block border border-blue-200">
            Discretionary
          </span>
        );
    }
  };

  // BSRIA Badge UI Renderer
  const renderBSRIABadge = (risk: BSRIARisk, score?: number) => {
    const scoreText = score ? ` (${score})` : '';
    switch (risk) {
      case 'Critical':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
            Critical{scoreText}
          </span>
        );
      case 'High':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            High{scoreText}
          </span>
        );
      case 'Medium':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            Medium{scoreText}
          </span>
        );
      case 'Low':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-50 text-slate-500 border border-slate-200">
            Low{scoreText}
          </span>
        );
    }
  };

  // Due Date Status Indicator
  const renderDueDateBadge = (dueDate?: string) => {
    if (!dueDate) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono text-slate-400 bg-slate-50 border border-slate-200">
          Unscheduled
        </span>
      );
    }
    const today = new Date().toISOString().split('T')[0];
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const isOverdue = dueDate < today;
    const isDueSoon = dueDate >= today && dueDate <= in30Days;

    if (isOverdue) {
      return (
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-medium bg-rose-50 text-rose-800 border border-rose-200 shadow-2xs" title="PPM Overdue - Action Required">
          <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
          <span>{dueDate}</span>
          <span className="bg-rose-700 text-white font-semibold px-1 py-0.2 rounded text-[9px] uppercase tracking-wide">
            Overdue
          </span>
        </div>
      );
    }
    if (isDueSoon) {
      return (
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-medium bg-amber-50 text-amber-900 border border-amber-200 shadow-2xs" title="PPM Due within the next 30 days">
          <Clock className="w-3 h-3 text-amber-600 shrink-0" />
          <span>{dueDate}</span>
          <span className="bg-amber-200 text-amber-950 font-semibold px-1 py-0.2 rounded text-[9px] border border-amber-300 uppercase tracking-wide">
            Due &le;30d
          </span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium text-slate-700 bg-slate-50 border border-slate-200">
        {dueDate}
      </span>
    );
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-500" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-700 font-bold" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-700 font-bold" />
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
      
      {/* Selected Items Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-slate-900 text-white px-4 sm:px-5 py-2.5 border-b border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded bg-blue-800 text-white font-bold">
              <CheckSquare className="w-4 h-4" />
            </div>
            <span className="text-xs font-black uppercase tracking-wider">
              {selectedIds.length} {selectedIds.length === 1 ? 'Asset' : 'Assets'} Selected
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenBatchQRStickers && (
              <button
                type="button"
                id="btn-bulk-qr-stickers"
                onClick={() => {
                  const selectedAssets = assets.filter((a) => selectedIds.includes(a.id));
                  onOpenBatchQRStickers(selectedAssets);
                }}
                className="px-3 py-1.5 text-xs font-black text-blue-950 bg-cyan-300 hover:bg-cyan-200 rounded border border-cyan-400 uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Generate & print QR Code stickers for all selected assets"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-950" />
                <span>Print QR Stickers ({selectedIds.length})</span>
              </button>
            )}

            {onAutoAssignSFG20 && (
              <button
                type="button"
                onClick={() => onAutoAssignSFG20(selectedIds)}
                className="px-3 py-1.5 text-xs font-black text-blue-900 bg-amber-300 hover:bg-amber-400 rounded border border-amber-400 uppercase tracking-wider transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                title="Assign SFG20 standard PPM frequencies to all selected assets"
              >
                <Zap className="w-3.5 h-3.5 fill-blue-900" />
                <span>Assign SFG20 Frequency ({selectedIds.length})</span>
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
                className="px-3 py-1.5 text-xs font-black text-slate-900 bg-emerald-400 hover:bg-emerald-300 rounded border border-emerald-500 uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Duplicate & clone selected assets simultaneously"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Clone {selectedIds.length === 1 ? 'Asset' : `(${selectedIds.length}) Assets`}</span>
              </button>
            )}

            {onOpenBatchEdit && (
              <button
                type="button"
                onClick={onOpenBatchEdit}
                className="px-3 py-1.5 text-xs font-black text-white bg-blue-700 hover:bg-blue-600 rounded border border-blue-500 uppercase tracking-wider transition-colors flex items-center gap-1 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Batch Edit</span>
              </button>
            )}

            {onBatchDelete && (
              <button
                type="button"
                onClick={onBatchDelete}
                className="px-3 py-1.5 text-xs font-black text-white bg-red-600 hover:bg-red-700 rounded border border-red-500 uppercase tracking-wider transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            )}

            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="px-2.5 py-1.5 text-xs font-bold text-blue-200 hover:text-white rounded uppercase transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200/90 bg-slate-50/90 sticky top-0 z-10 backdrop-blur-xs select-none">
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={onToggleSelectAll}
                  className="rounded border border-slate-300 text-blue-900 focus:ring-blue-600 cursor-pointer w-3.5 h-3.5"
                  title="Select all on this page"
                />
              </th>

              <th 
                onClick={() => handleSort('assetCode')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group"
              >
                <div className="flex items-center gap-1.5">
                  <span>Code</span>
                  {renderSortIcon('assetCode')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('assetDescription')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group min-w-[220px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Description</span>
                  {renderSortIcon('assetDescription')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('building')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group min-w-[170px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Building / Location</span>
                  {renderSortIcon('building')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('assetSystem')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group"
              >
                <div className="flex items-center gap-1.5">
                  <span>System</span>
                  {renderSortIcon('assetSystem')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('assignedTo')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group min-w-[160px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Assigned Contractor</span>
                  {renderSortIcon('assignedTo')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('sfg20Tier')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group text-center"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>SFG20 Tier</span>
                  {renderSortIcon('sfg20Tier')}
                </div>
              </th>

              <th 
                onClick={() => handleSort('bsriaRisk')}
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group"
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
                className="px-3 py-2.5 cursor-pointer hover:bg-slate-100/70 transition-colors group min-w-[130px] text-right"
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

          <tbody className="text-sm divide-y divide-slate-100 bg-white">
            {paginatedAssets.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-6 py-14 text-center">
                  <div className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto">
                    <div className="p-3 bg-slate-100 rounded-full text-slate-400">
                      <Layers className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="text-base font-black uppercase tracking-tight text-slate-800">
                        {totalAssetsCount === 0 || assets.length === 0 ? 'CAFM Asset Register is Empty' : 'No Assets Match Criteria'}
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-1">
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
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black tracking-wider text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors shadow-2xs uppercase cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-blue-900" />
                          <span>Reset to Baseline Default</span>
                        </button>
                      )}
                      {onOpenUpload && (
                        <button
                          type="button"
                          id="empty-state-upload-btn"
                          onClick={onOpenUpload}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black tracking-wider text-blue-900 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors shadow-2xs uppercase cursor-pointer"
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
                const activeCallout = activeCalloutMap.get(asset.id) || activeCalloutMap.get(asset.assetCode);
                return (
                  <tr 
                    key={asset.id} 
                    id={`asset-row-${asset.id}`}
                    ref={isNewlyCreated ? (el) => { if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } : undefined}
                    onClick={() => onEditAsset(asset)}
                    className={`border-b border-slate-100 transition-colors cursor-pointer group ${
                      isNewlyCreated
                        ? 'bg-emerald-50/90 hover:bg-emerald-100/90 border-l-4 border-l-emerald-600 ring-2 ring-emerald-400 ring-inset shadow-xs'
                        : isSelected
                        ? 'bg-blue-50/70 hover:bg-blue-100/70'
                        : asset.isVirtualParent
                        ? isOddRow
                          ? 'bg-slate-100/90 hover:bg-blue-50/80'
                          : 'bg-slate-50/80 hover:bg-blue-50/80'
                        : isOddRow
                        ? 'bg-slate-50/75 hover:bg-blue-50/80'
                        : 'bg-white hover:bg-blue-50/80'
                    }`}
                    title="Click to open Asset Information & PPM Editor"
                  >
                    
                    {/* Checkbox */}
                    <td 
                      className="px-3 py-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(asset.id)}
                        className="rounded border border-slate-300 text-blue-900 focus:ring-blue-700 cursor-pointer w-3.5 h-3.5"
                      />
                    </td>

                    {/* Asset Code - Bold Blue */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-blue-900 text-xs sm:text-[13px] tabular-nums flex-wrap">
                        <span className="group-hover:underline">{asset.assetCode}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyToClipboard(asset.assetCode);
                          }}
                          className="text-slate-300 hover:text-slate-600 p-0.5 rounded transition-colors"
                          title="Copy Asset Code"
                        >
                          {copiedCode === asset.assetCode ? (
                            <Check className="w-3 h-3 text-emerald-600" />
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
                              onOpenCalloutModal?.(activeCallout);
                            }}
                            className={`ml-1 px-1.5 py-0.5 rounded font-bold text-[9px] uppercase tracking-wider inline-flex items-center gap-1 shadow-2xs transition cursor-pointer ${
                              activeCallout.status === 'active'
                                ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                                : 'bg-amber-500 hover:bg-amber-600 text-white'
                            }`}
                            title={`Reactive Callout ${activeCallout.referenceNumber} (${activeCallout.status}): ${activeCallout.defectDescription}`}
                          >
                            <PhoneCall className="w-2.5 h-2.5" />
                            <span>{activeCallout.status === 'active' ? 'Callout Active' : 'Defect Ongoing'}</span>
                          </button>
                        )}
                      </div>
                      <div className="text-[10px] font-mono font-medium text-slate-400 uppercase mt-0.5 tabular-nums">
                        QTY: {asset.assetQuantity}
                      </div>
                    </td>

                    {/* Description & Group */}
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 text-xs sm:text-sm line-clamp-2 group-hover:text-blue-950">
                        {asset.assetDescription}
                      </div>
                      
                      <div className="flex items-center gap-1.5 mt-0.5 font-medium text-[11px]">
                        {asset.isVirtualParent ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-50 text-purple-800 px-1.5 py-0.5 rounded border border-purple-200 uppercase tracking-wider" title="Virtual Parent Category">
                            <Layers className="w-2.5 h-2.5" />
                            {asset.assetGroup || 'PARENT GROUP'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                            {asset.assetGroup || 'PHYSICAL'}
                          </span>
                        )}
                        
                        {asset.costCentre && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            · {asset.costCentre}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Building & Location */}
                    <td className="px-3 py-2.5">
                      <div className="text-slate-700 font-semibold text-xs">
                        {isUnassignedBuilding(asset.building) ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-300 uppercase tracking-wider">
                            Unassigned
                          </span>
                        ) : (
                          <span className={asset.building === 'Estate Overheads' ? 'text-amber-700 font-bold italic' : ''}>
                            {asset.building}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5 font-medium">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[180px]">{asset.location || 'Location Not Specified'}</span>
                      </div>
                    </td>

                    {/* System & SFG20 Code */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span 
                        className="inline-block px-2 py-0.5 bg-slate-100 text-slate-800 rounded text-xs font-medium border border-slate-200" 
                        title={`${toNaturalLanguageSystem(asset.assetSystem)} — Covers: ${getSystemCoverage(asset.assetSystem)}`}
                      >
                        {toNaturalLanguageSystem(asset.assetSystem)}
                      </span>
                      <div 
                        className="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center gap-1 font-semibold" 
                        title={`SFG20 Code: ${asset.sfg20Code || getSFG20Code(asset.assetSystem)} — ${getSFG20Meaning(asset.sfg20Code || asset.assetSystem)}`}
                      >
                        <span className="text-blue-800 bg-blue-50 px-1 rounded border border-blue-200 font-mono">
                          {asset.sfg20Code || getSFG20Code(asset.assetSystem)}
                        </span>
                        <span className="text-slate-500 truncate max-w-[150px]">
                          {getSFG20Meaning(asset.sfg20Code || asset.assetSystem)}
                        </span>
                      </div>
                    </td>

                    {/* Assigned Contractor */}
                    <td className="px-3 py-2.5 whitespace-nowrap min-w-[160px]">
                      {asset.assignedTo && asset.assignedTo.trim() !== '' && asset.assignedTo.toLowerCase() !== 'unassigned' ? (
                        <div 
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold max-w-[210px] truncate ${
                            asset.assignedTo.toLowerCase().includes('catering') || asset.assignedTo.toLowerCase().includes('hobart') || asset.assignedTo.toLowerCase().includes('rational')
                              ? 'bg-amber-50 text-amber-950 border border-amber-300 ring-1 ring-amber-400/20'
                              : asset.assignedTo.toLowerCase() === 'in-house estates'
                              ? 'bg-slate-100 text-slate-800 border border-slate-300'
                              : 'bg-blue-50 text-blue-950 border border-blue-200'
                          }`}
                          title={`Assigned Contractor: ${asset.assignedTo}`}
                        >
                          <Briefcase className="w-3 h-3 text-slate-500 shrink-0" />
                          <span className="truncate">{asset.assignedTo}</span>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400 italic">
                          Unassigned
                        </span>
                      )}
                    </td>

                    {/* SFG20 Tier */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-center">
                      {renderSFG20Badge(asset.sfg20Tier)}
                    </td>

                    {/* BSRIA Risk */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {renderBSRIABadge(asset.bsriaRisk, asset.bsriaScore)}
                    </td>

                    {/* PPM Frequency */}
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {(() => {
                        const sfgRec = inferSFG20Frequency(asset.assetDescription, asset.assetSystem, asset.assetGroup, asset.sfg20Code, asset.sfg20Tier);
                        const isAligned = asset.ppmFrequency === sfgRec;
                        const sfgExplanation = getSFG20FrequencyExplanation(sfgRec, asset.sfg20Code);
                        return (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900 text-xs sm:text-sm">
                                {asset.ppmFrequency}
                              </span>
                              {isAligned ? (
                                <span 
                                  className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase tracking-tight"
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
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 uppercase tracking-tight transition cursor-pointer"
                                  title={`SFG20 Standard recommends ${sfgRec}. Click to align (${sfgExplanation})`}
                                >
                                  <Zap className="w-2.5 h-2.5 fill-amber-700" />
                                  <span>SFG20: {sfgRec}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </td>

                    {/* Next Due Date */}
                    <td className="px-3 py-2.5 whitespace-nowrap text-right">
                      {renderDueDateBadge(asset.nextDueDate)}
                    </td>

                    {/* Actions */}
                    <td 
                      className="px-3 py-2.5 whitespace-nowrap text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          id={`qr-asset-${asset.id}`}
                          onClick={() => {
                            if (onOpenQRSticker) {
                              onOpenQRSticker(asset);
                            } else if (onOpenPassport) {
                              onOpenPassport(asset);
                            }
                          }}
                          className="p-1.5 text-slate-600 hover:text-blue-900 bg-white hover:bg-blue-50 rounded border border-slate-200 transition-colors shadow-2xs cursor-pointer"
                          title={`Generate QR Code Tag Sticker & View Mobile Passport for ${asset.assetCode}`}
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>

                        <button
                          id={`pdf-asset-${asset.id}`}
                          onClick={() => generateSingleAssetPdf(asset)}
                          className="p-1.5 text-slate-600 hover:text-red-700 bg-white hover:bg-red-50 rounded border border-slate-200 transition-colors shadow-2xs cursor-pointer"
                          title={`Download Compliance PDF Passport for ${asset.assetCode}`}
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          id={`edit-asset-${asset.id}`}
                          onClick={() => onEditAsset(asset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:text-blue-900 rounded border border-slate-300 transition-colors shadow-2xs cursor-pointer"
                          title="Edit Asset Details & PPM"
                        >
                          <Wrench className="w-3 h-3 text-slate-500" />
                          <span>Edit</span>
                        </button>

                        {onCloneAssets && (
                          <button
                            id={`clone-asset-btn-${asset.id}`}
                            onClick={() => onCloneAssets([asset])}
                            className="p-1.5 text-slate-600 hover:text-emerald-700 bg-white hover:bg-emerald-50 rounded border border-slate-200 transition-colors shadow-2xs cursor-pointer"
                            title={`Clone & duplicate ${asset.assetCode}`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {onDeleteAsset && (
                          <button
                            id={`delete-asset-btn-${asset.id}`}
                            onClick={() => setAssetToDelete(asset)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded border border-transparent hover:border-red-200 transition-colors cursor-pointer"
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

      {/* Pagination Footer */}
      <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            Showing <strong className="text-slate-900 font-semibold">{sortedAssets.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong> to <strong className="text-slate-900 font-semibold">{Math.min(currentPage * pageSize, sortedAssets.length)}</strong> of <strong className="text-slate-900 font-semibold">{sortedAssets.length}</strong> assets
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Per page:</span>
            <select
              id="select-page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-white border border-slate-200 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-blue-700 cursor-pointer"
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
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-md font-semibold text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
          >
            Previous
          </button>
          
          <span className="px-2 text-xs font-semibold text-slate-800">
            Page {currentPage} of {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-md font-semibold text-xs text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs"
          >
            Next
          </button>
        </div>
      </div>

      {/* Asset Deletion Confirmation Modal */}
      {assetToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn overscroll-contain">
          <div className="bg-white rounded-lg shadow-2xl border-2 border-slate-200 w-full max-w-md overflow-hidden animate-scaleUp">
            <div className="bg-red-700 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-white" />
                <h3 className="text-sm font-black uppercase tracking-wider">Delete Asset Confirmation</h3>
              </div>
              <button
                onClick={() => setAssetToDelete(null)}
                className="text-red-100 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-700 font-bold leading-relaxed">
                Are you sure you want to permanently remove this asset from the Goodenough College CAFM Register?
              </p>

              <div className="bg-slate-50 border-2 border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5 font-bold">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 uppercase text-[10px]">Asset Code:</span>
                  <span className="font-mono text-blue-900 font-black">{assetToDelete.assetCode}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-500 uppercase text-[10px]">Description:</span>
                  <span className="text-slate-900 text-right">{assetToDelete.assetDescription}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 uppercase text-[10px]">Location:</span>
                  <span className="text-slate-700">{assetToDelete.building} • {assetToDelete.location}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 uppercase text-[10px]">System:</span>
                  <span className="text-slate-700 font-semibold">{toNaturalLanguageSystem(assetToDelete.assetSystem)}</span>
                </div>
              </div>

              <p className="text-[11px] text-red-600 font-medium italic">
                ⚠️ All associated maintenance logs and compliance records for this asset will also be removed.
              </p>

              <div className="pt-3 border-t-2 border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAssetToDelete(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border-2 border-slate-200 hover:border-slate-300 rounded-lg transition-colors uppercase"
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
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
