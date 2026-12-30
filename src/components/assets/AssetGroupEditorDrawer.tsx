import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Layers,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import type { AssetGroupAutoMatchRules, AssetItem, AssetNameAliasRule } from '../../types';
import type { AssetGroupSummary } from '../../utils/asset360';
import {
  matchesExplicitAutoMatchRules,
  normalizeAssetNameForGrouping,
} from '../../utils/assetGrouping';

export interface AssetGroupSavePayload {
  mode: 'create' | 'edit';
  groupId?: string;
  name: string;
  code: string;
  building: string;
  location: string;
  assetSystem: string;
  installDate?: string;
  expectedLifeYears?: number;
  warrantyExpiry?: string;
  midLifeOverhaulDate?: string;
  memberAssetIds: string[];
  autoMatchRules?: AssetGroupAutoMatchRules;
}

interface AssetGroupEditorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  group?: AssetGroupSummary | null;
  allAssets: AssetItem[];
  aliasRules?: AssetNameAliasRule[];
  tenantId?: string;
  defaultBuilding?: string;
  defaultSystem?: string;
  initialMemberIds?: string[];
  onSave: (payload: AssetGroupSavePayload) => Promise<void> | void;
}

export const AssetGroupEditorDrawer: React.FC<AssetGroupEditorDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  group,
  allAssets,
  aliasRules = [],
  tenantId,
  defaultBuilding = '',
  defaultSystem = 'Heating, Ventilation, Air Conditioning & Mechanical',
  initialMemberIds,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [building, setBuilding] = useState('');
  const [location, setLocation] = useState('');
  const [assetSystem, setAssetSystem] = useState('');
  const [installDate, setInstallDate] = useState('');
  const [expectedLifeYears, setExpectedLifeYears] = useState('');
  const [warrantyExpiry, setWarrantyExpiry] = useState('');
  const [midLifeOverhaulDate, setMidLifeOverhaulDate] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [enableAutoMatch, setEnableAutoMatch] = useState(false);
  const [ruleBuilding, setRuleBuilding] = useState('');
  const [ruleCategory, setRuleCategory] = useState('');
  const [ruleNormalizedName, setRuleNormalizedName] = useState('');
  const [ruleAliasesText, setRuleAliasesText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const physicalAssets = useMemo(
    () => allAssets.filter((a) => !a.isVirtualParent),
    [allAssets]
  );

  const availableBuildings = useMemo(() => {
    const set = new Set<string>();
    allAssets.forEach((a) => {
      if (a.building) set.add(a.building);
    });
    return Array.from(set).sort();
  }, [allAssets]);

  const availableSystems = useMemo(() => {
    const set = new Set<string>([
      'Heating, Ventilation, Air Conditioning & Mechanical',
      'Fire & Life Safety',
      'Water Services & Hygiene',
      'Electrical & Power Distribution',
      'Vertical Transportation',
      'Safety & Fall Protection',
      'Building Fabric & Estates',
    ]);
    allAssets.forEach((a) => {
      if (a.assetSystem) set.add(a.assetSystem);
    });
    return Array.from(set).sort();
  }, [allAssets]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSearchQuery('');
    setBuildingFilter('');
    if (mode === 'edit' && group) {
      setName(group.name || '');
      setCode(group.code || '');
      setBuilding(group.building || '');
      setLocation(group.location || '');
      setAssetSystem(group.assetSystem || defaultSystem);
      setInstallDate(group.explicitGroup?.installDate || group.parentAsset?.installDate || '');
      const life = group.explicitGroup?.expectedLifeYears || group.parentAsset?.expectedLifeYears;
      setExpectedLifeYears(life ? String(life) : '');
      setWarrantyExpiry(group.explicitGroup?.warrantyExpiry || group.parentAsset?.warrantyExpiry || '');
      setMidLifeOverhaulDate(
        group.explicitGroup?.midLifeOverhaulDate || group.parentAsset?.midLifeOverhaulDate || ''
      );
      const explicitOnlyIds = group.explicitGroup?.assetIds
        ? group.explicitGroup.assetIds
        : group.memberAssets.map((m) => m.id);
      setSelectedIds(explicitOnlyIds);
      const existingRules = group.autoMatchRules || group.explicitGroup?.autoMatchRules;
      setEnableAutoMatch(Boolean(existingRules));
      setRuleBuilding(existingRules?.building || existingRules?.siteId || '');
      setRuleCategory(existingRules?.category || '');
      setRuleNormalizedName(existingRules?.normalizedName || '');
      setRuleAliasesText((existingRules?.aliases || []).join(', '));
    } else {
      setName('');
      setCode(`GRP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`);
      setBuilding(defaultBuilding || availableBuildings[0] || 'Main Site');
      setLocation('');
      setAssetSystem(defaultSystem);
      setInstallDate('');
      setExpectedLifeYears('15');
      setWarrantyExpiry('');
      setMidLifeOverhaulDate('');
      setSelectedIds(initialMemberIds ? [...initialMemberIds] : []);
      setEnableAutoMatch(false);
      setRuleBuilding(defaultBuilding || '');
      setRuleCategory('');
      setRuleNormalizedName('');
      setRuleAliasesText('');
    }
  }, [isOpen, mode, group, defaultBuilding, defaultSystem, initialMemberIds, availableBuildings]);

  const draftAutoMatchRules = useMemo<AssetGroupAutoMatchRules | undefined>(() => {
    if (!enableAutoMatch) return undefined;
    const aliases = ruleAliasesText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const rules: AssetGroupAutoMatchRules = {
      ...(ruleBuilding.trim() ? { building: ruleBuilding.trim() } : {}),
      ...(ruleCategory.trim() ? { category: ruleCategory.trim() } : {}),
      ...(ruleNormalizedName.trim()
        ? { normalizedName: normalizeAssetNameForGrouping(ruleNormalizedName) }
        : {}),
      ...(aliases.length > 0 ? { aliases } : {}),
    };
    return rules.category || rules.normalizedName || (rules.aliases && rules.aliases.length > 0)
      ? rules
      : undefined;
  }, [enableAutoMatch, ruleBuilding, ruleCategory, ruleNormalizedName, ruleAliasesText]);

  const autoMatchedPreview = useMemo(() => {
    if (!draftAutoMatchRules) return [];
    return physicalAssets.filter((a) =>
      matchesExplicitAutoMatchRules(a, draftAutoMatchRules, aliasRules, tenantId)
    );
  }, [physicalAssets, draftAutoMatchRules, aliasRules, tenantId]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return physicalAssets
      .filter((a) => {
        if (buildingFilter && a.building !== buildingFilter) return false;
        if (!q) return true;
        return (
          a.assetCode.toLowerCase().includes(q) ||
          a.assetDescription.toLowerCase().includes(q) ||
          a.building.toLowerCase().includes(q) ||
          a.assetSystem.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aSel = selectedIds.includes(a.id) ? 0 : 1;
        const bSel = selectedIds.includes(b.id) ? 0 : 1;
        if (aSel !== bSel) return aSel - bSel;
        return a.assetCode.localeCompare(b.assetCode);
      });
  }, [physicalAssets, searchQuery, buildingFilter, selectedIds]);

  const toggleAsset = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a plant / system group name.');
      return;
    }
    if (!code.trim()) {
      setError('Please enter a group reference code.');
      return;
    }
    const parsedLife = expectedLifeYears.trim() ? Number(expectedLifeYears) : undefined;
    if (parsedLife !== undefined && (!Number.isFinite(parsedLife) || parsedLife <= 0 || parsedLife > 100)) {
      setError('Expected lifespan must be between 1 and 100 years.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        mode,
        groupId: mode === 'edit' ? group?.id : undefined,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        building: building.trim() || 'Estate Wide',
        location: location.trim() || 'Multiple Locations',
        assetSystem: assetSystem.trim() || 'General Building Services',
        installDate: installDate.trim() || undefined,
        expectedLifeYears: parsedLife,
        warrantyExpiry: warrantyExpiry.trim() || undefined,
        midLifeOverhaulDate: midLifeOverhaulDate.trim() || undefined,
        memberAssetIds: selectedIds,
        autoMatchRules: draftAutoMatchRules,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save plant group.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      zIndexClass="z-[75]"
      ariaLabel={mode === 'create' ? 'Create Plant Group' : 'Edit Plant Group'}
      panelClassName="bg-white dark:bg-slate-900 border-l border-[#E5E7EB] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
    >
      <div
        id="asset-group-editor-drawer"
        className="flex flex-col h-full overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center text-[#111827] dark:text-slate-100 shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-white truncate">
                {mode === 'create' ? 'Create Plant / System Group' : 'Edit Plant Group & Members'}
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 truncate">
                Group boiler banks, AHU sets, or risers for unified 360° compliance & cost roll-ups.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close group editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F8F9FA] dark:bg-slate-950/40">
            {error && (
              <div className="px-3 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 font-medium">
                {error}
              </div>
            )}

            {/* Group Details Card */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3.5">
              <div className="text-xs font-semibold text-[#111827] dark:text-slate-100">
                Group Identity & Location
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#6B7280] dark:text-slate-400 mb-1">
                    Group Name *
                  </label>
                  <input
                    id="group-editor-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., London House Main Boiler Bank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-200/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#6B7280] dark:text-slate-400 mb-1">
                    Group Code *
                  </label>
                  <input
                    id="group-editor-code-input"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="GC-PAR-BOIL-01"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#6B7280] dark:text-slate-400 mb-1">
                    Building / Site
                  </label>
                  <input
                    type="text"
                    list="asset-group-buildings-list"
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="London House"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                  <datalist id="asset-group-buildings-list">
                    {availableBuildings.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#6B7280] dark:text-slate-400 mb-1">
                    Plant Room / Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Basement Energy Centre"
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#6B7280] dark:text-slate-400 mb-1">
                  Primary System / Discipline
                </label>
                <select
                  value={assetSystem}
                  onChange={(e) => setAssetSystem(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                >
                  {availableSystems.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Optional Group Lifecycle Baseline */}
              <div className="pt-2 border-t border-[#E5E7EB] dark:border-slate-800">
                <div className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-2">
                  Group Lifecycle Baseline (Optional Fallback)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#6B7280] dark:text-slate-400 mb-1">
                      Installed
                    </label>
                    <input
                      type="date"
                      value={installDate}
                      onChange={(e) => setInstallDate(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B7280] dark:text-slate-400 mb-1">
                      Lifespan (Yrs)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={expectedLifeYears}
                      onChange={(e) => setExpectedLifeYears(e.target.value)}
                      placeholder="15"
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B7280] dark:text-slate-400 mb-1">
                      Warranty End
                    </label>
                    <input
                      type="date"
                      value={warrantyExpiry}
                      onChange={(e) => setWarrantyExpiry(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B7280] dark:text-slate-400 mb-1">
                      Mid-Life Overhaul
                    </label>
                    <input
                      type="date"
                      value={midLifeOverhaulDate}
                      onChange={(e) => setMidLifeOverhaulDate(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Optional Auto-Match Rules (Site + Category / Normalized Name / Aliases) */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#6B7280]" />
                  <div>
                    <div className="text-xs font-semibold text-[#111827] dark:text-slate-100">
                      Auto-Match Rules (Optional)
                    </div>
                    <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                      Automatically include future identical assets matching site + category or normalized name.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-slate-200 cursor-pointer shrink-0">
                  <input
                    id="group-editor-enable-automatch"
                    type="checkbox"
                    checked={enableAutoMatch}
                    onChange={(e) => setEnableAutoMatch(e.target.checked)}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                  />
                  <span>Enable</span>
                </label>
              </div>

              {enableAutoMatch && (
                <div className="pt-2 border-t border-[#E5E7EB] dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                        Match Site / Building
                      </label>
                      <select
                        value={ruleBuilding}
                        onChange={(e) => setRuleBuilding(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                      >
                        <option value="">Any Building</option>
                        {availableBuildings.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                        Match Category / System
                      </label>
                      <select
                        value={ruleCategory}
                        onChange={(e) => setRuleCategory(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                      >
                        <option value="">Any System</option>
                        {availableSystems.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                        Normalized Asset Name
                      </label>
                      <input
                        id="group-editor-rule-name"
                        type="text"
                        value={ruleNormalizedName}
                        onChange={(e) => setRuleNormalizedName(e.target.value)}
                        placeholder="e.g., 6kg co2 fire extinguisher"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                        Typo / Variant Aliases (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={ruleAliasesText}
                        onChange={(e) => setRuleAliasesText(e.target.value)}
                        placeholder="e.g., 6kg co2 fire extingusher"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800 text-[11px] text-[#6B7280] flex items-center justify-between">
                    <span>Live auto-match preview:</span>
                    <span className="font-mono font-semibold text-[#111827] dark:text-white">
                      {autoMatchedPreview.length} matching asset{autoMatchedPreview.length === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Member Assets Selector */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#111827] dark:text-slate-100">
                    Member Sub-Assets ({selectedIds.length} selected)
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    Select the physical units belonging to this plant group.
                  </p>
                </div>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-[11px] font-medium text-[#6B7280] hover:text-[#111827] dark:hover:text-white cursor-pointer"
                  >
                    Clear selection
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="group-editor-member-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter assets by code, description, or system..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs text-[#111827] dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>
                <select
                  value={buildingFilter}
                  onChange={(e) => setBuildingFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                >
                  <option value="">All Buildings</option>
                  {availableBuildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#E5E7EB] dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg">
                {filteredCandidates.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#6B7280] dark:text-slate-400">
                    No matching physical assets found.
                  </div>
                ) : (
                  filteredCandidates.map((asset) => {
                    const isChecked = selectedIds.includes(asset.id);
                    const assignedElsewhere =
                      asset.parentGroupId &&
                      asset.parentGroupId !== group?.id &&
                      !isChecked;
                    return (
                      <label
                        key={asset.id}
                        className={`flex items-center gap-3 px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#F3F4F6] dark:bg-slate-800/80'
                            : 'bg-white dark:bg-slate-900 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            isChecked
                              ? 'bg-[#111827] dark:bg-white border-[#111827] dark:border-white text-white dark:text-slate-900'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleAsset(asset.id)}
                          className="sr-only"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-[#111827] dark:text-slate-100">
                              {asset.assetCode}
                            </span>
                            <span className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                              {asset.building}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                            {asset.assetDescription}
                          </div>
                          {assignedElsewhere && (
                            <div className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">
                              Currently in another group ({asset.parentGroupName || asset.parentGroupId}) — selecting moves it here.
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 px-5 py-3.5 border-t border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
            <div className="text-xs text-[#6B7280] dark:text-slate-400 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{selectedIds.length} member unit{selectedIds.length === 1 ? '' : 's'}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="group-editor-save-btn"
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {mode === 'create' ? <Plus className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : mode === 'create' ? 'Create Group' : 'Save Group'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </SlideOverDrawer>
  );
};
