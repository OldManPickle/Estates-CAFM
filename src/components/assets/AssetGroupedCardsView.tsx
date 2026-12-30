import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Layers,
  MapPin,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AssetItem } from '../../types';
import type { AssetGroupRollupCard } from '../../utils/assetGrouping';
import { EntityChip } from '../shared/EntityChip';
import { ExceptionDot } from '../shared/StatusHairline';
import { formatShortUkDate } from '../../utils/ppmCompletion';

interface AssetGroupedCardsViewProps {
  groups: AssetGroupRollupCard[];
  onOpenGroup360: (group: AssetGroupRollupCard) => void;
  onInspectGroup: (group: AssetGroupRollupCard) => void;
  onExportGroupAuditBundle: (group: AssetGroupRollupCard) => void;
  onPromoteToExplicitGroup?: (group: AssetGroupRollupCard) => void;
  onOpenSingleAsset360?: (asset: AssetItem) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenPo?: (poId: string, poNumber: string) => void;
  emptyMessage?: string;
}

function formatGbp(amount: number): string {
  return `£${Number(amount || 0).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const AssetGroupedCardsView: React.FC<AssetGroupedCardsViewProps> = ({
  groups,
  onOpenGroup360,
  onInspectGroup,
  onExportGroupAuditBundle,
  onPromoteToExplicitGroup,
  onOpenSingleAsset360,
  onOpenAssetPassport,
  onOpenPo,
  emptyMessage = 'No asset groups matched the current filter criteria.',
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (groups.length === 0) {
    return (
      <div className="p-10 text-center bg-[#F8F9FA] dark:bg-slate-950/40">
        <Layers className="w-8 h-8 text-[#6B7280] mx-auto mb-2 opacity-60" />
        <p className="text-sm font-semibold text-[#111827] dark:text-white">{emptyMessage}</p>
        <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">
          Adjust filters or create an Explicit Group to organize identical or plant-linked assets.
        </p>
      </div>
    );
  }

  return (
    <div
      id="asset-grouped-cards-view"
      className="p-4 sm:p-5 bg-[#F8F9FA] dark:bg-slate-950/40 space-y-3"
    >
      {groups.map((grp) => {
        const isExpanded = Boolean(expandedIds[grp.id]);
        const { exceptions } = grp;
        const hasAnyException =
          exceptions.overdueRedPinkCount > 0 ||
          exceptions.soonestCertExpiry?.status === 'expired' ||
          exceptions.soonestCertExpiry?.status === 'expiring_soon' ||
          exceptions.openRemedialsCount > 0 ||
          exceptions.timelineClashCount > 0;

        const modeBadgeLabel =
          grp.groupKind === 'explicit'
            ? grp.autoMatchRules
              ? 'Explicit + Auto-Match'
              : 'Explicit Group'
            : grp.groupKind === 'same_name_site'
            ? 'Same Name · Site'
            : 'Type / Category';

        return (
          <article
            key={grp.id}
            data-asset-group-card={grp.id}
            className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5E7EB] dark:border-slate-800 overflow-hidden transition-colors"
          >
            {/* Card Header + Roll-Up Summary */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ExceptionDot
                      status={
                        exceptions.worstSeverity === 'critical'
                          ? 'critical'
                          : exceptions.worstSeverity === 'warning'
                          ? 'warning'
                          : 'ok'
                      }
                      size="sm"
                    />
                    <h3 className="text-sm sm:text-base font-semibold text-[#111827] dark:text-white tracking-tight">
                      {grp.name}
                    </h3>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700">
                      {grp.memberAssets.length} {grp.memberAssets.length === 1 ? 'record' : 'records'}
                      {grp.totalUnits > grp.memberAssets.length ? ` · ${grp.totalUnits} units` : ''}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F8F9FA] dark:bg-slate-800/80 text-[#6B7280] dark:text-slate-300 border border-[#E5E7EB] dark:border-slate-700">
                      {modeBadgeLabel}
                    </span>
                    {grp.autoMatchedAssetIds.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-[#F8F9FA] dark:bg-slate-800 text-[#6B7280] border border-[#E5E7EB] dark:border-slate-700">
                        <Sparkles className="w-3 h-3" />
                        {grp.autoMatchedAssetIds.length} auto-matched
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{grp.building}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{grp.location}</span>
                    </span>
                    <span className="font-mono text-[11px]">{grp.code}</span>
                    {grp.variantLabels.length > 1 && (
                      <span className="text-[11px] text-[#6B7280]">
                        Merged variants: {grp.variantLabels.slice(0, 3).join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-group-open-360={grp.id}
                    onClick={() => onOpenGroup360(grp)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Group 360°</span>
                  </button>

                  {grp.memberAssets.length > 0 && (
                    <button
                      type="button"
                      data-group-inspect-btn={grp.id}
                      onClick={() => onInspectGroup(grp)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 text-[#111827] dark:text-slate-100 border border-[#E5E7EB] dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                      title="Run grouped PPM / inspection with per-asset Pass / Fail / N/A sign-offs"
                    >
                      <CalendarCheck2 className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>Inspect ({grp.memberAssets.length})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-group-export-bundle={grp.id}
                    onClick={() => onExportGroupAuditBundle(grp)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 text-[#111827] dark:text-slate-100 border border-[#E5E7EB] dark:border-slate-700 text-xs font-medium transition-colors cursor-pointer"
                    title="Export SHA-256 Compliance Audit Bundle scoped to this group"
                  >
                    <Download className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>Audit Bundle</span>
                  </button>

                  {grp.groupKind !== 'explicit' && onPromoteToExplicitGroup && (
                    <button
                      type="button"
                      onClick={() => onPromoteToExplicitGroup(grp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8F9FA] dark:bg-slate-800/80 hover:bg-[#F3F4F6] text-[#6B7280] hover:text-[#111827] dark:text-slate-300 border border-[#E5E7EB] dark:border-slate-700 text-xs font-medium transition-colors cursor-pointer"
                      title="Save this smart set as a permanent Explicit Group with auto-match rules"
                    >
                      <span>Save Group</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Roll-Up KPI Strip (Additive Spend + Linked PO Chips) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2.5 border-t border-[#E5E7EB] dark:border-slate-800">
                <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                  <div className="text-[10px] font-semibold uppercase text-[#6B7280]">YTD Spend</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-[#111827] dark:text-white mt-0.5">
                    {formatGbp(grp.ytdSpendGross)}
                  </div>
                </div>
                <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                  <div className="text-[10px] font-semibold uppercase text-[#6B7280]">Lifetime Spend</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-[#111827] dark:text-white mt-0.5">
                    {formatGbp(grp.lifetimeSpendGross)}
                  </div>
                </div>
                <div className="col-span-2 px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                  <div className="text-[10px] font-semibold uppercase text-[#6B7280] mb-1">
                    Linked POs ({grp.linkedPos.length})
                  </div>
                  {grp.linkedPos.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {grp.linkedPos.slice(0, 3).map((po) => (
                        <EntityChip
                          key={po.id}
                          type="po"
                          id={po.id}
                          label={po.poNumber}
                          sublabel={formatGbp(po.grossAmount)}
                          size="xs"
                          onClick={() => onOpenPo?.(po.id, po.poNumber)}
                        />
                      ))}
                      {grp.linkedPos.length > 3 && (
                        <span className="text-[11px] font-mono text-[#6B7280]">
                          +{grp.linkedPos.length - 3} more
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-[#6B7280]">No linked purchase orders</span>
                  )}
                </div>
              </div>

              {/* Risk-Honest Worst-Case Exceptions Strip (Exception-only Amber / Red) */}
              {hasAnyException && (
                <div
                  data-group-worst-exceptions="true"
                  className={`px-3 py-2 rounded-lg border text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5 ${
                    exceptions.worstSeverity === 'critical'
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70 text-rose-900 dark:text-rose-200'
                      : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/70 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {exceptions.worstSeverity === 'critical' ? (
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    <span>Worst-Case Group Risk:</span>
                  </span>

                  {exceptions.overdueRedPinkCount > 0 && exceptions.oldestOverdueTask && (
                    <span className="font-medium">
                      {exceptions.overdueRedPinkCount} overdue SFG20 Red/Pink (oldest:{' '}
                      <span className="font-mono font-semibold">
                        {exceptions.oldestOverdueTask.assetCode}
                      </span>{' '}
                      · {exceptions.oldestOverdueTask.daysOverdue}d overdue)
                    </span>
                  )}

                  {exceptions.soonestCertExpiry &&
                    exceptions.soonestCertExpiry.status !== 'valid' && (
                      <span className="font-medium">
                        Cert {exceptions.soonestCertExpiry.status === 'expired' ? 'expired' : 'expiring'}:{' '}
                        {exceptions.soonestCertExpiry.title} ({exceptions.soonestCertExpiry.expiryDate})
                      </span>
                    )}

                  {exceptions.openRemedialsCount > 0 && (
                    <span className="font-medium">
                      {exceptions.openRemedialsCount} open remedial
                      {exceptions.openRemedialsCount === 1 ? '' : 's'}
                    </span>
                  )}

                  {exceptions.timelineClashCount > 0 && (
                    <span className="font-medium">
                      {exceptions.timelineClashCount} schedule clash
                      {exceptions.timelineClashCount === 1 ? '' : 'es'}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Expandable Serial-Level Member Units Footer */}
            <div className="border-t border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA]/70 dark:bg-slate-950/30">
              <button
                type="button"
                data-group-expand-units={grp.id}
                onClick={() => toggleExpand(grp.id)}
                className="w-full px-4 py-2 text-left flex items-center justify-between gap-2 text-xs font-medium text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isExpanded ? 'Hide' : 'Show'} {grp.memberAssets.length} serial-level asset
                    {grp.memberAssets.length === 1 ? '' : 's'}
                  </span>
                </span>
                <span className="text-[11px] font-mono">Serials &amp; locations preserved</span>
              </button>

              {isExpanded && grp.memberAssets.length > 0 && (
                <div className="border-t border-[#E5E7EB] dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-900">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wider text-[#6B7280] border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950/50">
                        <th className="px-4 py-2 font-semibold">Asset Code</th>
                        <th className="px-3 py-2 font-semibold">Serial / Tag</th>
                        <th className="px-3 py-2 font-semibold">Description &amp; Location</th>
                        <th className="px-3 py-2 font-semibold">Next Due</th>
                        <th className="px-4 py-2 text-right font-semibold">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                      {grp.memberAssets.map((member) => (
                        <tr
                          key={member.id}
                          className="hover:bg-[#F8F9FA] dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-2 font-mono font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {member.assetCode}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[#6B7280] whitespace-nowrap">
                            {member.serialNumber || '—'}
                          </td>
                          <td className="px-3 py-2 min-w-[200px]">
                            <div className="font-medium text-[#111827] dark:text-slate-100">
                              {member.assetDescription}
                            </div>
                            <div className="text-[11px] text-[#6B7280]">
                              {member.building} · {member.location || 'Unspecified location'}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[#111827] dark:text-slate-200 whitespace-nowrap">
                            {formatShortUkDate(member.nextDueDate)}
                          </td>
                          <td className="px-4 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {onOpenSingleAsset360 && (
                                <button
                                  type="button"
                                  onClick={() => onOpenSingleAsset360(member)}
                                  className="px-2 py-1 rounded border border-[#E5E7EB] dark:border-slate-700 text-[11px] font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  360°
                                </button>
                              )}
                              {onOpenAssetPassport && (
                                <button
                                  type="button"
                                  onClick={() => onOpenAssetPassport(member)}
                                  className="p-1 rounded border border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer"
                                  title="Open Asset Passport"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
