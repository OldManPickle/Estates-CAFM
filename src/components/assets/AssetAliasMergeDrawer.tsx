import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitMerge,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import type { AssetItem, AssetNameAliasRule } from '../../types';
import {
  normalizeAssetNameForGrouping,
  suggestPotentialTypoAliases,
} from '../../utils/assetGrouping';

interface AssetAliasMergeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  assets: AssetItem[];
  aliasRules: AssetNameAliasRule[];
  tenantId: string;
  currentIdentity: string;
  onSaveAliasRule: (rule: AssetNameAliasRule) => Promise<void> | void;
  onDeleteAliasRule: (ruleId: string) => Promise<void> | void;
}

export const AssetAliasMergeDrawer: React.FC<AssetAliasMergeDrawerProps> = ({
  isOpen,
  onClose,
  assets,
  aliasRules,
  tenantId,
  currentIdentity,
  onSaveAliasRule,
  onDeleteAliasRule,
}) => {
  const [canonicalName, setCanonicalName] = useState('');
  const [aliasesInput, setAliasesInput] = useState('');
  const [buildingScope, setBuildingScope] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const availableBuildings = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (!a.isVirtualParent && a.building) set.add(a.building);
    });
    return Array.from(set).sort();
  }, [assets]);

  const suggestions = useMemo(
    () => suggestPotentialTypoAliases(assets, aliasRules, tenantId),
    [assets, aliasRules, tenantId]
  );

  const handleApplySuggestion = async (
    canonical: string,
    variant: string,
    building?: string
  ) => {
    setError(null);
    const key = normalizeAssetNameForGrouping(canonical);
    const existing = aliasRules.find(
      (r) =>
        (r.canonicalNormalizedKey === key ||
          normalizeAssetNameForGrouping(r.canonicalName) === key) &&
        (r.building || '') === (building || '')
    );

    const rule: AssetNameAliasRule = existing
      ? {
          ...existing,
          aliases: Array.from(new Set([...existing.aliases, variant])),
          updatedAt: new Date().toISOString(),
          updatedBy: currentIdentity,
        }
      : {
          id: `ALIAS-${Date.now().toString(36).toUpperCase()}`,
          orgId: tenantId,
          canonicalName: canonical,
          canonicalNormalizedKey: key,
          aliases: [variant],
          ...(building ? { building } : {}),
          updatedAt: new Date().toISOString(),
          updatedBy: currentIdentity,
        };

    setSavingId(variant);
    try {
      await onSaveAliasRule(rule);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save alias merge rule.');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateManualRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanCanonical = canonicalName.trim();
    const parsedAliases = aliasesInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!cleanCanonical) {
      setError('Enter the canonical (clean) asset name to group under.');
      return;
    }
    if (parsedAliases.length === 0) {
      setError('Enter at least one typo or naming variant to merge.');
      return;
    }

    const key = normalizeAssetNameForGrouping(cleanCanonical);
    const rule: AssetNameAliasRule = {
      id: `ALIAS-${Date.now().toString(36).toUpperCase()}`,
      orgId: tenantId,
      canonicalName: cleanCanonical,
      canonicalNormalizedKey: key || cleanCanonical.toLowerCase(),
      aliases: Array.from(new Set(parsedAliases)),
      ...(buildingScope ? { building: buildingScope } : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: currentIdentity,
    };

    setSavingId('manual');
    try {
      await onSaveAliasRule(rule);
      setCanonicalName('');
      setAliasesInput('');
      setBuildingScope('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save alias rule.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      zIndexClass="z-[75]"
      ariaLabel="Merge Asset Naming Aliases & Typos"
      panelClassName="bg-white dark:bg-slate-900 border-l border-[#E5E7EB] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
    >
      <div id="asset-alias-merge-drawer" className="flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center text-[#111827] dark:text-slate-100 shrink-0">
              <GitMerge className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-white truncate">
                Smart Name Aliases &amp; Typo Merge
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 truncate">
                Merge spelling variants into one smart group while keeping every serial-level asset intact.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close alias merge drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F8F9FA] dark:bg-slate-950/40">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 font-medium">
              {error}
            </div>
          )}

          {/* Auto-Detected Near-Duplicate Typo Suggestions */}
          <section className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h3 className="text-xs font-semibold text-[#111827] dark:text-white">
                  Detected Naming Variants &amp; Typos
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#6B7280]">
                {suggestions.length} found
              </span>
            </div>

            {suggestions.length === 0 ? (
              <div className="px-3 py-4 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800 text-xs text-[#6B7280] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>No unmerged spelling variants detected across your sites.</span>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg overflow-hidden">
                {suggestions.map((sug) => (
                  <div
                    key={sug.id}
                    data-typo-suggestion-row="true"
                    className="p-3 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 font-medium">
                          “{sug.variantName}” ({sug.variantCount})
                        </span>
                        <span className="text-[#6B7280]">→</span>
                        <span className="px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white font-semibold">
                          “{sug.canonicalName}” ({sug.canonicalCount})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6B7280]">
                        Site: {sug.building || 'All Sites'} · Edit distance: {sug.editDistance} char{sug.editDistance === 1 ? '' : 's'}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-merge-suggestion-btn="true"
                      disabled={savingId !== null}
                      onClick={() =>
                        void handleApplySuggestion(
                          sug.canonicalName,
                          sug.variantName,
                          sug.building
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      <span>{savingId === sug.variantName ? 'Merging...' : 'Merge Typo'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Manual Alias Merge Rule Form */}
          <form
            onSubmit={handleCreateManualRule}
            className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3"
          >
            <h3 className="text-xs font-semibold text-[#111827] dark:text-white">
              Add Manual Name Alias Rule
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                  Canonical Group Name *
                </label>
                <input
                  id="alias-canonical-input"
                  type="text"
                  value={canonicalName}
                  onChange={(e) => setCanonicalName(e.target.value)}
                  placeholder="e.g., 6kg CO2 Fire Extinguisher"
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                  Site / Building Scope <span className="font-normal">(optional)</span>
                </label>
                <select
                  value={buildingScope}
                  onChange={(e) => setBuildingScope(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white"
                >
                  <option value="">All Sites in Company</option>
                  {availableBuildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#6B7280] mb-1">
                Variant / Typo Names to Merge (comma or newline separated) *
              </label>
              <textarea
                id="alias-variants-input"
                rows={2}
                value={aliasesInput}
                onChange={(e) => setAliasesInput(e.target.value)}
                placeholder="e.g., 6kg CO2 Fire Extingusher, CO2 Extinguisher 6kg"
                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-[#111827] dark:text-white resize-y"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingId !== null}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{savingId === 'manual' ? 'Saving...' : 'Save Alias Rule'}</span>
              </button>
            </div>
          </form>

          {/* Active Tenant Alias Rules */}
          <section className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#6B7280]" />
                <h3 className="text-xs font-semibold text-[#111827] dark:text-white">
                  Active Alias Rules ({aliasRules.length})
                </h3>
              </div>
            </div>

            {aliasRules.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No custom alias rules saved yet. Standard case, whitespace, plural, and unit-number normalization runs automatically.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg overflow-hidden">
                {aliasRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3 flex items-start justify-between gap-3 bg-white dark:bg-slate-900 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="font-semibold text-[#111827] dark:text-white flex items-center gap-2 flex-wrap">
                        <span>{rule.canonicalName}</span>
                        {rule.building && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280]">
                            {rule.building}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {rule.aliases.map((al) => (
                          <span
                            key={al}
                            className="text-[11px] px-2 py-0.5 rounded bg-[#F8F9FA] dark:bg-slate-800/80 border border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] dark:text-slate-300"
                          >
                            {al}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteAliasRule(rule.id)}
                      className="p-1.5 rounded-lg text-[#6B7280] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                      title="Delete alias rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </SlideOverDrawer>
  );
};
