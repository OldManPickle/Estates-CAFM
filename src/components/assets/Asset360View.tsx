import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileText,
  GitMerge,
  Layers,
  MapPin,
  Pencil,
  PhoneCall,
  Plus,
  Receipt,
  ShieldAlert,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetGroupKind,
  AssetItem,
  AssetNameAliasRule,
  ComplianceDocument,
  DocumentCategory,
  DocumentOutcome,
  ExplicitAssetGroup,
  SessionChangeLogEntry,
} from '../../types';
import type { RelationalDataset, RelationalEntityType } from '../../utils/relationalGraph';
import {
  buildAsset360Data,
  resolveAsset360GroupsByMode,
  resolveGroupForAsset,
  type Asset360TimelineFilter,
  type Asset360ViewMode,
  type AssetGroupSummary,
} from '../../utils/asset360';
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_CATEGORY_OPTIONS,
  DOCUMENT_OUTCOME_OPTIONS,
  formatFileSize,
} from '../../services/documentVaultService';
import { EntityChip } from '../shared/EntityChip';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { StatusHairline, ExceptionDot } from '../shared/StatusHairline';
import { CostBreakdownBar } from '../shared/CostBreakdownBar';
import { UniversalVisualTimeline } from '../shared/UniversalVisualTimeline';
import { DocumentUploadModal, type DocumentUploadPayload } from '../documents/DocumentUploadModal';
import {
  AssetGroupEditorDrawer,
  type AssetGroupSavePayload,
} from './AssetGroupEditorDrawer';

export interface Asset360Target {
  mode: Asset360ViewMode;
  assetId?: string;
  groupId?: string;
  groupKind?: AssetGroupKind;
}

interface Asset360ViewProps {
  target: Asset360Target;
  onChangeTarget: (next: Asset360Target) => void;
  onBackToRegister: () => void;
  dataset: RelationalDataset;
  documents: ComplianceDocument[];
  changeLogs: SessionChangeLogEntry[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  tenantId?: string;
  companyName: string;
  currentIdentity: string;
  isLoading?: boolean;
  errorMessage?: string | null;
  canEdit?: boolean;
  onNavigateEntity: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenAssetEdit?: (asset: AssetItem) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onSaveGroup: (payload: AssetGroupSavePayload) => Promise<void> | void;
  onInspectGroupAssets?: (assets: AssetItem[], groupLabel: string) => void;
  onOpenAliasMergeDrawer?: () => void;
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onVerifyDocument?: (doc: ComplianceDocument) => Promise<void> | void;
  onUpdateDocument?: (
    doc: ComplianceDocument,
    patch: Partial<
      Pick<
        ComplianceDocument,
        'title' | 'category' | 'certificateNumber' | 'issuedDate' | 'expiryDate' | 'outcome' | 'notes'
      >
    >
  ) => Promise<void> | void;
  onAuditBundleExported?: (scopeLabel: string, fileName: string, assetCode?: string) => void;
}

function formatGbp(amount: number): string {
  return `£${Number(amount || 0).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getPoStatusBadgeClass(status: string): string {
  if (status === 'rejected' || status === 'cancelled') {
    return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70';
  }
  if (status === 'pending_approval') {
    return 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
  }
  return 'bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700';
}

export const Asset360View: React.FC<Asset360ViewProps> = ({
  target,
  onChangeTarget,
  onBackToRegister,
  dataset,
  documents,
  changeLogs,
  explicitGroups = [],
  aliasRules = [],
  tenantId,
  companyName,
  currentIdentity,
  isLoading = false,
  errorMessage = null,
  canEdit = true,
  onNavigateEntity,
  onOpenAssetEdit,
  onOpenAssetPassport,
  onSaveGroup,
  onInspectGroupAssets,
  onOpenAliasMergeDrawer,
  onUploadDocument,
  onVerifyDocument,
  onUpdateDocument,
  onAuditBundleExported,
}) => {
  const [timelineFilter, setTimelineFilter] = useState<Asset360TimelineFilter>('all');
  const [timelineLimit, setTimelineLimit] = useState<number>(30);
  const [isGroupEditorOpen, setIsGroupEditorOpen] = useState(false);
  const [groupEditorMode, setGroupEditorMode] = useState<'create' | 'edit'>('edit');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadTargetAssetId, setUploadTargetAssetId] = useState<string>('');
  const [editingDoc, setEditingDoc] = useState<ComplianceDocument | null>(null);
  const [docEditForm, setDocEditForm] = useState<{
    title: string;
    category: DocumentCategory;
    certificateNumber: string;
    issuedDate: string;
    expiryDate: string;
    outcome: DocumentOutcome;
    notes: string;
  }>({
    title: '',
    category: 'statutory_certificate',
    certificateNumber: '',
    issuedDate: '',
    expiryDate: '',
    outcome: 'Pass',
    notes: '',
  });
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);
  const [savingDocEdit, setSavingDocEdit] = useState(false);
  const [exportStatusNotice, setExportStatusNotice] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<ComplianceDocument | null>(null);

  const activeGroupKind: AssetGroupKind = target.groupKind || 'explicit';

  const groups = useMemo(
    () =>
      resolveAsset360GroupsByMode({
        assets: dataset.assets,
        tenantId,
        explicitGroups,
        aliasRules,
        mode: activeGroupKind,
      }),
    [dataset.assets, tenantId, explicitGroups, aliasRules, activeGroupKind]
  );

  const physicalAssets = useMemo(
    () => dataset.assets.filter((a) => !a.isVirtualParent),
    [dataset.assets]
  );

  // Resolve active asset and active group gracefully even if target IDs are stale or omitted
  const resolvedSelection = useMemo(() => {
    let activeGroup: AssetGroupSummary | null = target.groupId
      ? groups.find((g) => g.id === target.groupId) || null
      : null;
    let activeAsset: AssetItem | null = target.assetId
      ? physicalAssets.find((a) => a.id === target.assetId) || null
      : null;

    if (!activeGroup && activeAsset) {
      activeGroup = resolveGroupForAsset(activeAsset, groups);
    }

    let effectiveMode: Asset360ViewMode = target.mode;
    if (effectiveMode === 'group' && !activeGroup) {
      activeGroup = groups[0] || null;
      if (!activeGroup) {
        effectiveMode = 'single';
      }
    }

    if (effectiveMode === 'single' && !activeAsset) {
      activeAsset = activeGroup?.memberAssets[0] || physicalAssets[0] || null;
      if (activeAsset && !activeGroup) {
        activeGroup = resolveGroupForAsset(activeAsset, groups);
      }
    }

    return {
      mode: effectiveMode,
      activeGroup,
      activeAsset,
    };
  }, [target, groups, physicalAssets]);

  const data = useMemo(
    () =>
      buildAsset360Data({
        mode: resolvedSelection.mode,
        activeAsset: resolvedSelection.activeAsset,
        activeGroup: resolvedSelection.activeGroup,
        dataset,
        documents,
        changeLogs,
        tenantId,
      }),
    [resolvedSelection, dataset, documents, changeLogs, tenantId]
  );

  const filteredTimeline = useMemo(() => {
    if (timelineFilter === 'all') return data.timeline;
    return data.timeline.filter((ev) => ev.category === timelineFilter);
  }, [data.timeline, timelineFilter]);

  const visibleTimeline = useMemo(
    () => filteredTimeline.slice(0, timelineLimit),
    [filteredTimeline, timelineLimit]
  );

  const canToggleMode = Boolean(
    resolvedSelection.activeGroup &&
      (resolvedSelection.activeGroup.memberAssets.length > 0 || resolvedSelection.activeAsset)
  );

  const handleModeSwitch = (nextMode: Asset360ViewMode) => {
    setTimelineLimit(30);
    if (nextMode === 'group' && resolvedSelection.activeGroup) {
      onChangeTarget({
        mode: 'group',
        groupId: resolvedSelection.activeGroup.id,
        assetId: resolvedSelection.activeAsset?.id,
        groupKind: activeGroupKind,
      });
    } else if (nextMode === 'single') {
      const targetAsset =
        resolvedSelection.activeAsset ||
        resolvedSelection.activeGroup?.memberAssets[0] ||
        physicalAssets[0];
      if (targetAsset) {
        onChangeTarget({
          mode: 'single',
          assetId: targetAsset.id,
          groupId: resolvedSelection.activeGroup?.id,
          groupKind: activeGroupKind,
        });
      }
    }
  };

  const handleGroupKindChange = (nextKind: AssetGroupKind) => {
    setTimelineLimit(30);
    const nextGroups = resolveAsset360GroupsByMode({
      assets: dataset.assets,
      tenantId,
      explicitGroups,
      aliasRules,
      mode: nextKind,
    });
    const matched = resolvedSelection.activeAsset
      ? resolveGroupForAsset(resolvedSelection.activeAsset, nextGroups)
      : nextGroups[0] || null;
    onChangeTarget({
      mode: 'group',
      groupKind: nextKind,
      groupId: matched?.id || nextGroups[0]?.id,
      assetId: resolvedSelection.activeAsset?.id,
    });
  };

  const handleExportAuditBundle = async () => {
    setExportStatusNotice('Preparing PDF audit bundle...');
    try {
      const { exportAsset360AuditBundlePdf } = await import('../../utils/asset360AuditBundlePdf');
      const fileName = exportAsset360AuditBundlePdf(data, {
        companyName,
        exportedBy: currentIdentity,
      });
      setExportStatusNotice(`Audit bundle downloaded (${fileName})`);
      onAuditBundleExported?.(
        data.mode === 'group' ? `Group: ${data.title}` : `Asset: ${data.code}`,
        fileName,
        data.code
      );
      window.setTimeout(() => setExportStatusNotice(null), 4500);
    } catch (err) {
      console.error('Failed to export Asset 360 PDF audit bundle:', err);
      setExportStatusNotice('Could not generate PDF audit bundle right now — please retry.');
      window.setTimeout(() => setExportStatusNotice(null), 4500);
    }
  };

  const handleOpenEditGroup = () => {
    if (resolvedSelection.activeGroup) {
      setGroupEditorMode('edit');
    } else {
      setGroupEditorMode('create');
    }
    setIsGroupEditorOpen(true);
  };

  const handleOpenCreateGroup = () => {
    setGroupEditorMode('create');
    setIsGroupEditorOpen(true);
  };

  const handleVerifyDoc = async (docItem: ComplianceDocument) => {
    if (!onVerifyDocument) return;
    setVerifyingDocId(docItem.id);
    try {
      await onVerifyDocument(docItem);
    } finally {
      setVerifyingDocId(null);
    }
  };

  const startEditDoc = (docItem: ComplianceDocument) => {
    setEditingDoc(docItem);
    setDocEditForm({
      title: docItem.title || '',
      category: docItem.category,
      certificateNumber: docItem.certificateNumber || '',
      issuedDate: docItem.issuedDate || '',
      expiryDate: docItem.expiryDate || '',
      outcome: docItem.outcome || 'Pass',
      notes: docItem.notes || '',
    });
  };

  const handleSaveDocEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc || !onUpdateDocument) return;
    setSavingDocEdit(true);
    try {
      await onUpdateDocument(editingDoc, {
        title: docEditForm.title.trim() || editingDoc.title,
        category: docEditForm.category,
        certificateNumber: docEditForm.certificateNumber.trim() || undefined,
        issuedDate: docEditForm.issuedDate.trim() || undefined,
        expiryDate: docEditForm.expiryDate.trim() || undefined,
        outcome: docEditForm.outcome,
        notes: docEditForm.notes.trim() || undefined,
      });
      setEditingDoc(null);
    } finally {
      setSavingDocEdit(false);
    }
  };

  const openUploadForScope = () => {
    const defaultAsset =
      resolvedSelection.mode === 'single'
        ? resolvedSelection.activeAsset
        : resolvedSelection.activeGroup?.memberAssets[0] || resolvedSelection.activeGroup?.parentAsset;
    setUploadTargetAssetId(defaultAsset?.id || '');
    setIsUploadModalOpen(true);
  };

  const uploadTargetAsset = useMemo(() => {
    if (uploadTargetAssetId) {
      return dataset.assets.find((a) => a.id === uploadTargetAssetId) || null;
    }
    return resolvedSelection.activeAsset || resolvedSelection.activeGroup?.memberAssets[0] || null;
  }, [uploadTargetAssetId, dataset.assets, resolvedSelection]);

  // Loading Skeleton State
  if (isLoading) {
    return (
      <div id="asset-360-view-loading" className="space-y-5 animate-pulse">
        <div className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 h-80 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800" />
          <div className="xl:col-span-5 h-80 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800" />
        </div>
      </div>
    );
  }

  // Error State
  if (errorMessage) {
    return (
      <div
        id="asset-360-view-error"
        className="rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/70 p-6 flex items-start justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
              Unable to load Asset 360 overview
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">{errorMessage}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToRegister}
          className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 text-xs font-medium text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] cursor-pointer"
        >
          Back to Register
        </button>
      </div>
    );
  }

  // Empty Register Fallback
  if (!resolvedSelection.activeAsset && !resolvedSelection.activeGroup) {
    return (
      <div
        id="asset-360-view-empty"
        className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-10 text-center space-y-3"
      >
        <div className="w-11 h-11 rounded-xl bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center mx-auto text-[#6B7280]">
          <Layers className="w-5 h-5" />
        </div>
        <h2 className="text-base font-semibold text-[#111827] dark:text-white">
          No assets or plant groups yet
        </h2>
        <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-md mx-auto">
          Add physical assets in the register or create a plant group (such as a boiler bank or AHU set) to unlock unified Asset 360 telemetry.
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={onBackToRegister}
            className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] cursor-pointer"
          >
            Go to Asset Register
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleOpenCreateGroup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Plant Group</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div id="asset-360-view" className="space-y-5">
      {/* =================================================================== */}
      {/* 1. Header & Mode Switching (Group View / Single Asset)              */}
      {/* =================================================================== */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 sm:p-5 space-y-4">
        {/* Top Breadcrumb + Quick Switcher + Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            id="asset-360-breadcrumbs"
            aria-label="Asset 360 breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B7280] dark:text-slate-400"
          >
            <button
              id="asset-360-back-register-btn"
              type="button"
              onClick={onBackToRegister}
              className="inline-flex items-center gap-1 font-medium text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Asset Register</span>
            </button>

            {resolvedSelection.activeGroup && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                {data.mode === 'single' ? (
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('group')}
                    className="font-medium text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white transition-colors truncate max-w-[240px] cursor-pointer"
                  >
                    {resolvedSelection.activeGroup.name}
                  </button>
                ) : (
                  <span className="font-semibold text-[#111827] dark:text-white truncate max-w-[260px]">
                    {resolvedSelection.activeGroup.name}
                  </span>
                )}
              </>
            )}

            {data.mode === 'single' && resolvedSelection.activeAsset && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                <span className="font-semibold text-[#111827] dark:text-white font-mono">
                  {resolvedSelection.activeAsset.assetCode}
                </span>
              </>
            )}
          </nav>

          {/* Direct Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Group Mode Selector (Explicit | Same Name Site | Type/Category) */}
            <div
              id="asset-360-group-kind-toggle"
              role="radiogroup"
              aria-label="Asset 360 Grouping Mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700"
            >
              {(
                [
                  { id: 'explicit' as const, label: 'Explicit' },
                  { id: 'same_name_site' as const, label: 'Same Name (Site)' },
                  { id: 'type_category' as const, label: 'Type / Category' },
                ] as const
              ).map((kindOpt) => (
                <button
                  key={kindOpt.id}
                  id={`asset-360-kind-${kindOpt.id}-btn`}
                  type="button"
                  role="radio"
                  aria-checked={activeGroupKind === kindOpt.id}
                  onClick={() => handleGroupKindChange(kindOpt.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeGroupKind === kindOpt.id
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {kindOpt.label}
                </button>
              ))}
            </div>

            {/* Scope Jump Selector */}
            <select
              id="asset-360-scope-selector"
              aria-label="Switch Asset or Plant Group"
              value={
                data.mode === 'group' && resolvedSelection.activeGroup
                  ? `group:${resolvedSelection.activeGroup.id}`
                  : resolvedSelection.activeAsset
                  ? `asset:${resolvedSelection.activeAsset.id}`
                  : ''
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val.startsWith('group:')) {
                  onChangeTarget({ mode: 'group', groupId: val.slice(6), groupKind: activeGroupKind });
                } else if (val.startsWith('asset:')) {
                  const assetId = val.slice(6);
                  const found = physicalAssets.find((a) => a.id === assetId);
                  const grp = resolveGroupForAsset(found, groups);
                  onChangeTarget({ mode: 'single', assetId, groupId: grp?.id, groupKind: activeGroupKind });
                }
              }}
              className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs font-medium text-[#111827] dark:text-slate-100 max-w-[230px]"
            >
              {groups.length > 0 && (
                <optgroup
                  label={
                    activeGroupKind === 'same_name_site'
                      ? 'Same-Name Sets (Site-Scoped)'
                      : activeGroupKind === 'type_category'
                      ? 'Type / Category Sets'
                      : 'Explicit Plant & System Groups'
                  }
                >
                  {groups.map((g) => (
                    <option key={g.id} value={`group:${g.id}`}>
                      [{g.memberAssets.length}] {g.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Individual Assets">
                {physicalAssets.map((a) => (
                  <option key={a.id} value={`asset:${a.id}`}>
                    {a.assetCode} — {a.assetDescription.slice(0, 42)}
                  </option>
                ))}
              </optgroup>
            </select>

            {data.mode === 'group' && data.scopedAssets.length > 0 && onInspectGroupAssets && (
              <button
                id="asset-360-inspect-group-btn"
                type="button"
                onClick={() => onInspectGroupAssets(data.scopedAssets, data.title)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                title="Run multi-asset PPM / inspection with per-unit Pass / Fail / N/A sign-offs"
              >
                <CalendarCheck2 className="w-3.5 h-3.5 text-[#6B7280] dark:text-slate-400" />
                <span>Inspect Group ({data.scopedAssets.length})</span>
              </button>
            )}

            {onOpenAliasMergeDrawer && activeGroupKind === 'same_name_site' && (
              <button
                id="asset-360-merge-aliases-btn"
                type="button"
                onClick={onOpenAliasMergeDrawer}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5 text-[#6B7280]" />
                <span>Merge Aliases</span>
              </button>
            )}

            {canEdit && (
              <button
                id="asset-360-edit-group-btn"
                type="button"
                onClick={handleOpenEditGroup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#6B7280] dark:text-slate-400" />
                <span>
                  {resolvedSelection.activeGroup
                    ? activeGroupKind === 'explicit'
                      ? 'Edit Group'
                      : 'Save Explicit Group'
                    : 'Create Group'}
                </span>
              </button>
            )}

            <button
              id="asset-360-export-audit-btn"
              type="button"
              onClick={handleExportAuditBundle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit Bundle</span>
            </button>
          </div>
        </div>

        {/* Title, Metadata & Group View / Single Asset Segmented Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pt-1">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 font-mono text-[11px] font-semibold text-[#111827] dark:text-slate-100">
                {data.code}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F8F9FA] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 text-[11px] font-medium text-[#6B7280] dark:text-slate-300">
                {data.mode === 'group'
                  ? `Grouped Plant · ${data.scopedAssets.length} Unit${data.scopedAssets.length === 1 ? '' : 's'}`
                  : 'Single Asset 360°'}
              </span>
              {data.isSingleItemGroup && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F8F9FA] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 text-[11px] text-[#6B7280] dark:text-slate-400">
                  Single-unit group
                </span>
              )}
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-[#111827] dark:text-white tracking-tight">
              {data.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280] dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>{data.building}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{data.location}</span>
              </span>
              <span className="truncate">{data.subtitle}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Group View / Single Asset Segmented Toggle */}
            {canToggleMode && (
              <div
                id="asset-360-mode-toggle"
                role="tablist"
                aria-label="Asset 360 view mode"
                className="inline-flex items-center p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700"
              >
                <button
                  id="asset-360-mode-group-btn"
                  type="button"
                  role="tab"
                  aria-selected={data.mode === 'group'}
                  onClick={() => handleModeSwitch('group')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    data.mode === 'group'
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  Group View
                </button>
                <button
                  id="asset-360-mode-single-btn"
                  type="button"
                  role="tab"
                  aria-selected={data.mode === 'single'}
                  onClick={() => handleModeSwitch('single')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    data.mode === 'single'
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  Single Asset
                </button>
              </div>
            )}

            {data.mode === 'single' && resolvedSelection.activeAsset && (
              <>
                {onOpenAssetPassport && (
                  <button
                    type="button"
                    onClick={() => onOpenAssetPassport(resolvedSelection.activeAsset!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>Passport</span>
                  </button>
                )}
                {canEdit && onOpenAssetEdit && (
                  <button
                    type="button"
                    onClick={() => onOpenAssetEdit(resolvedSelection.activeAsset!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>Edit Asset</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Clickable Sub-Asset Chips (when in a group) */}
        {resolvedSelection.activeGroup && (
          <div
            id="asset-360-sub-asset-chips"
            className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center gap-2"
          >
            <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mr-1">
              Sub-Assets ({resolvedSelection.activeGroup.memberAssets.length}):
            </span>
            {resolvedSelection.activeGroup.memberAssets.length === 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-slate-400">
                <span>No sub-assets assigned to this group yet.</span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={handleOpenEditGroup}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-dashed border-slate-300 dark:border-slate-600 text-xs font-medium text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Member Assets</span>
                  </button>
                )}
              </div>
            ) : (
              resolvedSelection.activeGroup.memberAssets.map((member) => {
                const isActiveSingle =
                  data.mode === 'single' && resolvedSelection.activeAsset?.id === member.id;
                const risk = data.subAssetRisks[member.id];
                const dotColor =
                  risk?.riskLevel === 'critical'
                    ? 'bg-rose-500'
                    : risk?.riskLevel === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-slate-300 dark:bg-slate-600';

                return (
                  <button
                    key={member.id}
                    type="button"
                    data-sub-asset-chip={member.id}
                    onClick={() =>
                      onChangeTarget({
                        mode: 'single',
                        assetId: member.id,
                        groupId: resolvedSelection.activeGroup!.id,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      isActiveSingle
                        ? 'bg-[#111827] dark:bg-white text-white dark:text-slate-900 border-[#111827] dark:border-white'
                        : 'bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-100 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#E5E7EB]/80 dark:hover:bg-slate-700'
                    }`}
                    title={`${member.assetCode} — ${member.assetDescription}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                    <span className="font-mono text-[11px] font-semibold">{member.assetCode}</span>
                    <span
                      className={`truncate max-w-[140px] hidden sm:inline ${
                        isActiveSingle ? 'text-slate-300 dark:text-slate-600' : 'text-[#6B7280] dark:text-slate-400'
                      }`}
                    >
                      {member.assetDescription}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Export Confirmation Notice */}
        {exportStatusNotice && (
          <div className="px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs text-[#111827] dark:text-slate-100 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{exportStatusNotice}</span>
          </div>
        )}

        {/* Risk-Honest Exception Strip (only displayed when real exceptions exist) */}
        {data.riskCallouts.length > 0 && (
          <div
            id="asset-360-risk-callouts"
            className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1"
          >
            {data.riskCallouts.map((rc) => {
              const isCritical = rc.severity === 'critical';
              return (
                <div
                  key={rc.id}
                  className={`px-3 py-2 rounded-lg border flex items-start justify-between gap-2 text-xs ${
                    isCritical
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70 text-rose-900 dark:text-rose-200'
                      : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/70 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        isCritical ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <span className="font-semibold">{rc.title}: </span>
                      <span className="opacity-90">{rc.detail}</span>
                    </div>
                  </div>
                  {rc.assetId && data.mode === 'group' && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeTarget({
                          mode: 'single',
                          assetId: rc.assetId,
                          groupId: resolvedSelection.activeGroup?.id,
                        })
                      }
                      className="shrink-0 underline font-semibold text-[11px] cursor-pointer"
                    >
                      Inspect
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* =================================================================== */}
      {/* 2. 4-Strip Summary Row (Risk-Honest Aggregation)                    */}
      {/* =================================================================== */}
      <section
        id="asset-360-summary-strip"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* Card 1: Lifecycle & Lifespan */}
        <div
          id="asset-360-card-lifecycle"
          className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Lifecycle & Lifespan
            </span>
            {data.lifecycle.hasData && (
              <span
                className={`text-xs font-mono font-semibold ${
                  data.lifecycle.isPastEndOfLife
                    ? 'text-rose-600 dark:text-rose-400'
                    : data.lifecycle.isNearEndOfLife
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-[#111827] dark:text-white'
                }`}
              >
                {data.lifecycle.rawElapsedPct}% elapsed
              </span>
            )}
          </div>

          {data.lifecycle.hasData ? (
            <div className="space-y-2.5">
              <div>
                <div className="text-sm font-bold text-[#111827] dark:text-white">
                  {data.lifecycle.remainingLabel}
                </div>
                {data.lifecycle.worstCaseAsset && (
                  <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate">
                    Oldest unit:{' '}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeTarget({
                          mode: 'single',
                          assetId: data.lifecycle.worstCaseAsset!.assetId,
                          groupId: resolvedSelection.activeGroup?.id,
                        })
                      }
                      className="font-mono font-semibold text-[#111827] dark:text-slate-200 hover:underline cursor-pointer"
                    >
                      {data.lifecycle.worstCaseAsset.assetCode}
                    </button>{' '}
                    ({data.lifecycle.trackedAssetCount}/{data.lifecycle.totalAssetCount} tracked)
                  </div>
                )}
              </div>

              {/* Standardized Lifespan StatusHairline with Warranty & Mid-Life Overhaul Markers */}
              <div className="space-y-1.5">
                <StatusHairline
                  valuePct={data.lifecycle.elapsedPct}
                  warningThresholdPct={80}
                  isWarning={data.lifecycle.isNearEndOfLife}
                  isBreached={data.lifecycle.isPastEndOfLife}
                  thickness="4px"
                  markers={[
                    ...(data.lifecycle.warrantyMarkerPct !== null
                      ? [
                          {
                            pct: data.lifecycle.warrantyMarkerPct,
                            label: `Warranty End: ${data.lifecycle.warrantyExpiry}`,
                            tone: (data.lifecycle.warrantyActive === false ? 'warning' : 'neutral') as
                              | 'warning'
                              | 'neutral',
                          },
                        ]
                      : []),
                    ...(data.lifecycle.midLifeMarkerPct !== null
                      ? [
                          {
                            pct: data.lifecycle.midLifeMarkerPct,
                            label: `Mid-Life Overhaul: ${data.lifecycle.midLifeOverhaulDate}`,
                            tone: 'neutral' as const,
                          },
                        ]
                      : []),
                  ]}
                  title={`Installed ${data.lifecycle.installDate} → Expected End ${data.lifecycle.expectedEndDate}`}
                />
                <div className="flex items-center justify-between text-[11px] font-mono text-[#6B7280] dark:text-slate-400">
                  <span>{data.lifecycle.installDate}</span>
                  <span>{data.lifecycle.expectedEndDate}</span>
                </div>
              </div>

              {/* Optional Markers Legend */}
              {(data.lifecycle.warrantyExpiry || data.lifecycle.midLifeOverhaulDate) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#6B7280] dark:text-slate-400 pt-1 border-t border-[#E5E7EB] dark:border-slate-800">
                  {data.lifecycle.warrantyExpiry && (
                    <span>
                      Warranty: <strong className="font-mono text-[#111827] dark:text-slate-200">{data.lifecycle.warrantyExpiry}</strong>
                      {data.lifecycle.warrantyActive === false ? ' (Ended)' : ''}
                    </span>
                  )}
                  {data.lifecycle.midLifeOverhaulDate && (
                    <span>
                      Overhaul: <strong className="font-mono text-[#111827] dark:text-slate-200">{data.lifecycle.midLifeOverhaulDate}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-3 text-xs text-[#6B7280] dark:text-slate-400 space-y-1.5">
              <p>No installation date or expected lifespan set yet.</p>
              {canEdit && data.mode === 'single' && resolvedSelection.activeAsset && onOpenAssetEdit && (
                <button
                  type="button"
                  onClick={() => onOpenAssetEdit(resolvedSelection.activeAsset!)}
                  className="text-[#111827] dark:text-slate-200 font-semibold underline cursor-pointer"
                >
                  Add lifecycle dates
                </button>
              )}
            </div>
          )}
        </div>

        {/* Card 2: PPM Compliance (SFG20 Red/Pink vs Amber/Green) */}
        <div
          id="asset-360-card-ppm"
          className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              PPM Compliance
            </span>
            <CalendarClock className="w-4 h-4 text-[#6B7280] dark:text-slate-400" />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
                {data.ppmCompliance.overallCompletionRatePct !== null
                  ? `${data.ppmCompliance.overallCompletionRatePct}%`
                  : '—'}
              </div>
              <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                {data.ppmCompliance.compliantTasks}/{data.ppmCompliance.totalTasks} on track
              </span>
            </div>

            {/* SFG20 Split Rows */}
            <div className="space-y-1.5 pt-1 border-t border-[#E5E7EB] dark:border-slate-800 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[#111827] dark:text-slate-200 font-medium">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span>SFG20 Red/Pink (Statutory)</span>
                </span>
                <span
                  className={`font-mono font-semibold ${
                    data.ppmCompliance.statutoryMandatory.overdue > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-[#111827] dark:text-slate-200'
                  }`}
                >
                  {data.ppmCompliance.statutoryMandatory.completionRatePct !== null
                    ? `${data.ppmCompliance.statutoryMandatory.completionRatePct}%`
                    : '—'}{' '}
                  ({data.ppmCompliance.statutoryMandatory.compliant}/{data.ppmCompliance.statutoryMandatory.total})
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>Amber/Green (Optimal)</span>
                </span>
                <span className="font-mono font-medium text-[#6B7280] dark:text-slate-300">
                  {data.ppmCompliance.optimalDiscretionary.completionRatePct !== null
                    ? `${data.ppmCompliance.optimalDiscretionary.completionRatePct}%`
                    : '—'}{' '}
                  ({data.ppmCompliance.optimalDiscretionary.compliant}/{data.ppmCompliance.optimalDiscretionary.total})
                </span>
              </div>
            </div>

            {/* Worst-Case Overdue Callout */}
            {data.ppmCompliance.oldestOverdueTask ? (
              <div className="px-2 py-1.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 text-[11px] text-rose-800 dark:text-rose-300 truncate">
                <strong>Oldest overdue:</strong> {data.ppmCompliance.oldestOverdueTask.assetCode} ({data.ppmCompliance.oldestOverdueTask.daysOverdue}d)
              </div>
            ) : data.ppmCompliance.nextDueTask ? (
              <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                Next due: <span className="font-mono text-[#111827] dark:text-slate-200">{data.ppmCompliance.nextDueTask.nextDueDate}</span> ({data.ppmCompliance.nextDueTask.assetCode})
              </div>
            ) : (
              <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                No scheduled PPM tasks in scope.
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Reactives & Call-Outs */}
        <div
          id="asset-360-card-reactives"
          className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Reactives & Call-Outs
            </span>
            <Wrench className="w-4 h-4 text-[#6B7280] dark:text-slate-400" />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
                {data.reactives.periodCount}
              </div>
              <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                Last 12m ({data.reactives.totalCount} total)
              </span>
            </div>

            {data.reactives.openRemedialsCount > 0 ? (
              <div
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-semibold ${
                  data.reactives.criticalOpenCount > 0
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/70 text-rose-800 dark:text-rose-300'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/70 text-amber-800 dark:text-amber-300'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {data.reactives.openRemedialsCount} Open Remedial{data.reactives.openRemedialsCount === 1 ? '' : 's'}
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                0 open remedials · All faults closed
              </div>
            )}

            {/* Last Contractor Call-Out */}
            <div className="pt-1.5 border-t border-[#E5E7EB] dark:border-slate-800 text-[11px]">
              {data.reactives.lastContractorCallout ? (
                <div className="space-y-1">
                  <div className="text-[#6B7280] dark:text-slate-400 flex items-center justify-between gap-2">
                    <span>Last call-out:</span>
                    <span className="font-mono">{data.reactives.lastContractorCallout.date.slice(0, 10)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <EntityChip
                      type="callout"
                      id={data.reactives.lastContractorCallout.id}
                      label={data.reactives.lastContractorCallout.referenceNumber}
                      size="xs"
                      onClick={() =>
                        onNavigateEntity(
                          'callout',
                          data.reactives.lastContractorCallout!.id,
                          data.reactives.lastContractorCallout!.referenceNumber
                        )
                      }
                    />
                    <span className="text-[#111827] dark:text-slate-200 truncate max-w-[140px]">
                      {data.reactives.lastContractorCallout.contractorName}
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-[#6B7280] dark:text-slate-400">
                  No contractor call-outs logged.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Cost & POs */}
        <div
          id="asset-360-card-costing"
          className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Cost & Purchase Orders
            </span>
            <Receipt className="w-4 h-4 text-[#6B7280] dark:text-slate-400" />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
                  {formatGbp(data.costing.ytdSpendGross)}
                </div>
                <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  YTD Gross · Lifetime{' '}
                  <strong className="font-mono text-[#111827] dark:text-slate-200">
                    {formatGbp(data.costing.lifetimeSpendGross)}
                  </strong>
                </div>
              </div>
              <span className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400 shrink-0">
                {data.costing.totalPoCount} PO{data.costing.totalPoCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="pt-1.5 border-t border-[#E5E7EB] dark:border-slate-800">
              {data.costing.recentPos.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {data.costing.recentPos.slice(0, 3).map((po) => (
                    <EntityChip
                      key={po.id}
                      type="po"
                      id={po.id}
                      label={po.poNumber}
                      sublabel={formatGbp(po.grossAmount)}
                      size="xs"
                      maxWidthClass="max-w-[180px]"
                      onClick={() => onNavigateEntity('po', po.id, po.poNumber)}
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  No purchase orders linked yet.
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2B. Universal Visual Timeline (Single Asset / Grouped Plant Track)  */}
      {/* =================================================================== */}
      <UniversalVisualTimeline
        scopeType={data.mode === 'group' ? 'group' : 'asset'}
        scopeId={
          data.mode === 'group'
            ? resolvedSelection.activeGroup?.id
            : resolvedSelection.activeAsset?.id
        }
        dataset={dataset}
        tenantId={tenantId}
        changeLogs={changeLogs}
        explicitGroups={explicitGroups}
        aliasRules={aliasRules}
        defaultAssetGroupKind={activeGroupKind}
        activeGroupOverride={data.mode === 'group' ? resolvedSelection.activeGroup : null}
        defaultZoom="quarter"
        onNavigateEntity={onNavigateEntity}
      />

      {/* =================================================================== */}
      {/* 3, 4 & 5. Main Split Layout: Timeline (Left) + Vault & Cost (Right) */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* 3. Unified Activity Timeline (7 cols) */}
        <section
          id="asset-360-timeline-section"
          className="xl:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
                  Unified Activity Timeline
                </h2>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  Chronological record of PPM visits, reactives, contractor call-outs, POs, and modifications.
                </p>
              </div>
              <span className="text-xs font-mono text-[#6B7280] dark:text-slate-400">
                {filteredTimeline.length} shown
              </span>
            </div>

            {/* Filter Tabs */}
            <div
              id="asset-360-timeline-tabs"
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
            >
              {(
                [
                  { id: 'all', label: 'All Events', count: data.timelineCounts.all },
                  { id: 'ppm', label: 'PPM Visits', count: data.timelineCounts.ppm },
                  { id: 'reactive', label: 'Reactives', count: data.timelineCounts.reactive },
                  { id: 'callout', label: 'Contractor Call-Outs', count: data.timelineCounts.callout },
                  { id: 'po', label: 'POs', count: data.timelineCounts.po },
                ] as const
              ).map((tab) => {
                const active = timelineFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-timeline-tab={tab.id}
                    onClick={() => {
                      setTimelineFilter(tab.id);
                      setTimelineLimit(30);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111827] dark:bg-white text-white dark:text-slate-900 border-[#111827] dark:border-white'
                        : 'bg-[#F8F9FA] dark:bg-slate-800/70 text-[#6B7280] dark:text-slate-300 border-[#E5E7EB] dark:border-slate-700 hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[10px] ${
                        active ? 'text-slate-300 dark:text-slate-600' : 'text-[#6B7280] dark:text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 max-h-[680px] overflow-y-auto">
            {filteredTimeline.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Clock className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="text-xs font-semibold text-[#111827] dark:text-slate-200">
                  No matching activity events
                </div>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  {data.isEmptyGroup
                    ? 'Assign sub-assets to this plant group to see aggregated maintenance history.'
                    : 'No events recorded under this filter yet.'}
                </p>
              </div>
            ) : (
              visibleTimeline.map((ev) => {
                const CategoryIcon =
                  ev.category === 'ppm'
                    ? CalendarClock
                    : ev.category === 'reactive'
                    ? Wrench
                    : ev.category === 'callout'
                    ? PhoneCall
                    : ev.category === 'po'
                    ? Receipt
                    : Pencil;

                const dotClass =
                  ev.severity === 'critical'
                    ? 'bg-rose-500'
                    : ev.severity === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-slate-400 dark:bg-slate-500';

                return (
                  <div
                    key={ev.id}
                    className="px-4 sm:px-5 py-3.5 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 w-7 h-7 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center text-[#6B7280] dark:text-slate-400 shrink-0 relative">
                        <CategoryIcon className="w-3.5 h-3.5" />
                        <span
                          className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-900 ${dotClass}`}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {ev.primaryEntity ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateEntity(
                                    ev.primaryEntity!.type,
                                    ev.primaryEntity!.id,
                                    ev.primaryEntity!.label
                                  )
                                }
                                className="text-xs font-semibold text-[#111827] dark:text-white hover:underline text-left truncate cursor-pointer"
                              >
                                {ev.title}
                              </button>
                            ) : (
                              <span className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                                {ev.title}
                              </span>
                            )}
                            {ev.statusLabel && (
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border capitalize shrink-0 ${
                                  ev.severity === 'critical'
                                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                    : ev.severity === 'warning'
                                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                    : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300 border-[#E5E7EB] dark:border-slate-700'
                                }`}
                              >
                                {ev.statusLabel}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400 shrink-0">
                            {ev.dateLabel}
                          </span>
                        </div>

                        <p className="text-xs text-[#6B7280] dark:text-slate-300 line-clamp-2">
                          {ev.summary}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {ev.chips.map((chip, idx) => (
                            <EntityChip
                              key={`${ev.id}-chip-${idx}`}
                              type={chip.type}
                              id={chip.id}
                              label={chip.label}
                              sublabel={chip.sublabel}
                              size="xs"
                              onClick={() => onNavigateEntity(chip.type, chip.id, chip.label)}
                            />
                          ))}
                          {ev.actor && (
                            <span className="text-[11px] text-[#6B7280] dark:text-slate-400 ml-1">
                              by {ev.actor}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <LoadMoreBar
            shownCount={visibleTimeline.length}
            totalCount={filteredTimeline.length}
            itemLabel="events"
            stepSize={30}
            onLoadMore={() => setTimelineLimit((prev) => prev + 30)}
            onShowAll={() => setTimelineLimit(filteredTimeline.length)}
          />
        </section>

        {/* Right Column: Paperwork & Compliance Vault (4) + Cost Breakdown & POs (5) */}
        <div className="xl:col-span-5 space-y-5">
          {/* 4. Paperwork & Compliance Vault */}
          <section
            id="asset-360-vault-section"
            className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111827] dark:text-white flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#6B7280]" />
                  <span>Paperwork & Compliance Vault</span>
                  <span className="font-mono text-xs text-[#6B7280]">({data.vault.totalCount})</span>
                </h2>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  Statutory certs, inspections, OEM manuals, commissioning & warranties.
                </p>
              </div>
              {canEdit && onUploadDocument && (
                <button
                  id="asset-360-upload-doc-btn"
                  type="button"
                  onClick={openUploadForScope}
                  disabled={!uploadTargetAsset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>+ Upload Document</span>
                </button>
              )}
            </div>

            {/* Inline Update Document Metadata Form */}
            {editingDoc && (
              <form
                id="asset-360-doc-edit-form"
                onSubmit={handleSaveDocEdit}
                className="p-4 bg-[#F8F9FA] dark:bg-slate-800/60 border-b border-[#E5E7EB] dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111827] dark:text-white">
                    Update Document Details
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingDoc(null)}
                    className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={docEditForm.title}
                  onChange={(e) => setDocEditForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Document title"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#111827] dark:text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={docEditForm.category}
                    onChange={(e) =>
                      setDocEditForm((f) => ({
                        ...f,
                        category: e.target.value as DocumentCategory,
                      }))
                    }
                    className="px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#111827] dark:text-white"
                  >
                    {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                  <select
                    value={docEditForm.outcome}
                    onChange={(e) =>
                      setDocEditForm((f) => ({
                        ...f,
                        outcome: e.target.value as DocumentOutcome,
                      }))
                    }
                    className="px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#111827] dark:text-white"
                  >
                    {DOCUMENT_OUTCOME_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        Outcome: {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={docEditForm.certificateNumber}
                    onChange={(e) =>
                      setDocEditForm((f) => ({ ...f, certificateNumber: e.target.value }))
                    }
                    placeholder="Cert #"
                    className="px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#111827] dark:text-white"
                  />
                  <input
                    type="date"
                    value={docEditForm.issuedDate}
                    onChange={(e) => setDocEditForm((f) => ({ ...f, issuedDate: e.target.value }))}
                    title="Issued date"
                    className="px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#111827] dark:text-white"
                  />
                  <input
                    type="date"
                    value={docEditForm.expiryDate}
                    onChange={(e) => setDocEditForm((f) => ({ ...f, expiryDate: e.target.value }))}
                    title="Expiry date"
                    className="px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#111827] dark:text-white"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingDoc(null)}
                    className="px-2.5 py-1 rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#6B7280] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDocEdit}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>{savingDocEdit ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 max-h-[340px] overflow-y-auto">
              {data.vault.items.length === 0 ? (
                <div className="p-7 text-center space-y-1.5">
                  <FileText className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
                  <div className="text-xs font-semibold text-[#111827] dark:text-slate-200">
                    No compliance paperwork attached
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    Upload statutory certificates, OEM manuals, commissioning sheets, or warranties.
                  </p>
                </div>
              ) : (
                data.vault.items.map((item) => {
                  const isExpired = item.expiryStatus === 'expired';
                  const isExpiring = item.expiryStatus === 'expiring_30d';
                  const expiryDot = isExpired
                    ? 'bg-rose-500'
                    : isExpiring
                    ? 'bg-amber-500'
                    : item.expiryStatus === 'valid'
                    ? 'bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-600';

                  return (
                    <div
                      key={item.doc.id}
                      data-vault-doc-id={item.doc.id}
                      className="px-4 py-3 space-y-2 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${expiryDot}`} />
                            <span className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                              {item.doc.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-[#6B7280] dark:text-slate-400">
                            <span>{DOCUMENT_CATEGORY_LABELS[item.doc.category] || item.doc.category}</span>
                            {item.doc.assetCode && data.mode === 'group' && (
                              <span className="font-mono text-[#111827] dark:text-slate-200">
                                · {item.doc.assetCode}
                              </span>
                            )}
                            <span>· {formatFileSize(item.doc.fileSizeBytes)}</span>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 text-[11px] font-mono font-semibold ${
                            isExpired
                              ? 'text-rose-600 dark:text-rose-400'
                              : isExpiring
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#6B7280] dark:text-slate-400'
                          }`}
                        >
                          {item.relativeCountdown}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[10px] text-[#6B7280] dark:text-slate-400">
                          {item.isVerified ? (
                            <span className="inline-flex items-center gap-1 text-[#111827] dark:text-slate-200 font-medium">
                              <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>
                                Verified by {item.doc.verifiedBy} ({(item.doc.verifiedAt || '').slice(0, 10)})
                              </span>
                            </span>
                          ) : (
                            <span>Awaiting staff verification</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.doc.downloadUrl) {
                                window.open(item.doc.downloadUrl, '_blank', 'noopener,noreferrer');
                              } else {
                                setPreviewDoc(item.doc);
                              }
                            }}
                            className="px-2 py-0.5 rounded border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] cursor-pointer"
                          >
                            View
                          </button>

                          {canEdit && onVerifyDocument && !item.isVerified && (
                            <button
                              type="button"
                              disabled={verifyingDocId === item.doc.id}
                              onClick={() => handleVerifyDoc(item.doc)}
                              className="px-2 py-0.5 rounded border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] cursor-pointer"
                            >
                              {verifyingDocId === item.doc.id ? 'Verifying...' : 'Verify'}
                            </button>
                          )}

                          {canEdit && onUpdateDocument && (
                            <button
                              type="button"
                              onClick={() => startEditDoc(item.doc)}
                              className="px-2 py-0.5 rounded border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-[#6B7280] dark:text-slate-300 hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
                            >
                              Update
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* 5. Cost Breakdown & PO Allocation */}
          <section
            id="asset-360-costing-section"
            className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111827] dark:text-white">
                  Cost Breakdown & PO Allocation
                </h2>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  Spend split across PPM Maintenance, Reactive Repairs, and Spares & Parts.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#111827] dark:text-white">
                {formatGbp(data.costing.allocation.totalAllocated)}
              </span>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Standardized Horizontal Stacked Breakdown Bar */}
              <div id="asset-360-cost-stacked-bar">
                <CostBreakdownBar
                  ppmAmount={data.costing.allocation.ppmMaintenance.amount}
                  ppmPct={data.costing.allocation.ppmMaintenance.pct}
                  reactiveAmount={data.costing.allocation.reactiveRepairs.amount}
                  reactivePct={data.costing.allocation.reactiveRepairs.pct}
                  sparesAmount={data.costing.allocation.sparesAndParts.amount}
                  sparesPct={data.costing.allocation.sparesAndParts.pct}
                  totalAmount={data.costing.allocation.totalAllocated}
                />
              </div>

              {/* Compact Clickable PO Roll-Up Rows */}
              <div className="border-t border-[#E5E7EB] dark:border-slate-800 pt-3">
                <div className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-2">
                  Linked Purchase Orders ({data.costing.poRows.length})
                </div>

                {data.costing.poRows.length === 0 ? (
                  <div className="p-4 text-center rounded-lg border border-dashed border-[#E5E7EB] dark:border-slate-700 text-xs text-[#6B7280] dark:text-slate-400">
                    No purchase orders allocated to this {data.mode === 'group' ? 'group' : 'asset'} yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg overflow-hidden">
                    {data.costing.poRows.slice(0, 8).map((po) => (
                      <div
                        key={po.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onNavigateEntity('po', po.id, po.poNumber)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onNavigateEntity('po', po.id, po.poNumber);
                          }
                        }}
                        className="px-3 py-2.5 bg-white dark:bg-slate-900 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-[#111827] dark:text-white">
                              {po.poNumber}
                            </span>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium capitalize ${getPoStatusBadgeClass(
                                po.status
                              )}`}
                            >
                              {po.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                            {po.contractorName} · {po.title}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-xs font-semibold text-[#111827] dark:text-white">
                            {formatGbp(po.grossAmount)}
                          </div>
                          <div className="text-[10px] text-[#6B7280] dark:text-slate-400 font-mono">
                            {(po.requestedAt || '').slice(0, 10)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Document Preview Fallback Modal (when demo doc has no remote downloadUrl) */}
      {previewDoc && (
        <div className="fixed inset-0 z-[80] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-700 max-w-md w-full p-5 space-y-3 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
                  {previewDoc.title}
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                  {previewDoc.fileName} · {formatFileSize(previewDoc.fileSizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-lg bg-[#F8F9FA] dark:bg-slate-800 text-xs text-[#6B7280] dark:text-slate-300 space-y-1">
              <div>Category: {DOCUMENT_CATEGORY_LABELS[previewDoc.category] || previewDoc.category}</div>
              {previewDoc.certificateNumber && <div>Certificate #: {previewDoc.certificateNumber}</div>}
              {previewDoc.issuedDate && <div>Issued: {previewDoc.issuedDate}</div>}
              {previewDoc.expiryDate && <div>Expiry: {previewDoc.expiryDate}</div>}
              {previewDoc.notes && <div className="pt-1">{previewDoc.notes}</div>}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-3 py-1.5 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Editor Slide-Over Drawer */}
      <AssetGroupEditorDrawer
        isOpen={isGroupEditorOpen}
        onClose={() => setIsGroupEditorOpen(false)}
        mode={groupEditorMode}
        group={groupEditorMode === 'edit' ? resolvedSelection.activeGroup : null}
        allAssets={dataset.assets}
        aliasRules={aliasRules}
        tenantId={tenantId}
        defaultBuilding={data.building}
        defaultSystem={data.assetSystem}
        initialMemberIds={
          groupEditorMode === 'create' && resolvedSelection.activeAsset
            ? [resolvedSelection.activeAsset.id]
            : undefined
        }
        onSave={onSaveGroup}
      />

      {/* Upload Document Modal (pre-scoped to active asset or selected group sub-asset) */}
      {isUploadModalOpen && onUploadDocument && uploadTargetAsset && (
        <DocumentUploadModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          entityType="asset"
          entityId={uploadTargetAsset.id}
          asset={uploadTargetAsset}
          defaultCategory="statutory_certificate"
          onUpload={onUploadDocument}
        />
      )}
    </div>
  );
};
