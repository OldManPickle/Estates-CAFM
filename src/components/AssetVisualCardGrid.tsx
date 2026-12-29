import React from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  QrCode,
  Upload,
} from 'lucide-react';
import type { AssetItem, CalloutRecord } from '../types';
import { getSystemVisualMeta } from '../utils/visualSystemIcons';
import { formatDateUk } from './ppm/ppmScheduleTypes';

export interface AssetVisualCardGridProps {
  assets: AssetItem[];
  selectedIdSet: Set<string>;
  today: string;
  in30Days: string;
  activeCalloutsByAssetId?: Map<string, CalloutRecord>;
  onToggleSelect: (id: string) => void;
  onOpenPassport?: (asset: AssetItem) => void;
  onOpenAsset360?: (asset: AssetItem) => void;
  onEditAsset: (asset: AssetItem) => void;
  onCompletePpm?: (asset: AssetItem) => void;
  onOpenQRSticker?: (asset: AssetItem) => void;
  onOpenNewAsset?: () => void;
  onOpenUpload?: () => void;
}

function getDaysUntil(isoDate: string, todayIso: string): number | null {
  const a = Date.parse(`${isoDate}T00:00:00Z`);
  const b = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((a - b) / (24 * 60 * 60 * 1000));
}

export const AssetVisualCardGrid: React.FC<AssetVisualCardGridProps> = ({
  assets,
  selectedIdSet,
  today,
  in30Days,
  activeCalloutsByAssetId,
  onToggleSelect,
  onOpenPassport,
  onOpenAsset360,
  onEditAsset,
  onCompletePpm,
  onOpenQRSticker,
  onOpenNewAsset,
  onOpenUpload,
}) => {
  if (assets.length === 0) {
    return (
      <div className="px-6 py-14 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
          <Building2 className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            No matching assets found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Adjust your filters or register a new piece of plant equipment.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-1">
          {onOpenNewAsset && (
            <button
              type="button"
              onClick={onOpenNewAsset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Asset</span>
            </button>
          )}
          {onOpenUpload && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Register</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      id="asset-visual-card-grid"
      className="p-4 sm:p-5 bg-slate-50/50 dark:bg-slate-950/30 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
    >
      {assets.map((asset) => {
        const isSelected = selectedIdSet.has(asset.id);
        const sysMeta = getSystemVisualMeta(asset.assetSystem, asset.assetDescription);
        const SysIcon = sysMeta.icon;
        const due = (asset.nextDueDate || '').trim();
        const hasValidDue = Boolean(due && due !== 'Unscheduled' && /^\d{4}-\d{2}-\d{2}$/.test(due));
        const isOverdue = hasValidDue && due < today;
        const isDueSoon = hasValidDue && !isOverdue && due <= in30Days;
        const daysUntil = hasValidDue ? getDaysUntil(due, today) : null;
        const activeCallout =
          activeCalloutsByAssetId?.get(asset.id) ||
          activeCalloutsByAssetId?.get(asset.assetCode.trim().toLowerCase());

        const statusPill = isOverdue
          ? {
              label: 'Overdue',
              className:
                'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/70',
            }
          : isDueSoon
          ? {
              label: daysUntil !== null && daysUntil >= 0 ? `Due in ${daysUntil}d` : 'Due soon',
              className:
                'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/70',
            }
          : hasValidDue
          ? {
              label: 'Compliant',
              className:
                'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70',
            }
          : {
              label: 'Unscheduled',
              className:
                'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700',
            };

        return (
          <div
            key={asset.id}
            role="button"
            tabIndex={0}
            onClick={() => (onOpenPassport ? onOpenPassport(asset) : onEditAsset(asset))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (onOpenPassport) onOpenPassport(asset);
                else onEditAsset(asset);
              }
            }}
            className={`group rounded-2xl bg-white dark:bg-slate-900 border p-4 sm:p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
              isSelected
                ? 'border-blue-600 dark:border-blue-400 ring-2 ring-blue-500/20 shadow-xs'
                : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'
            }`}
          >
            {/* Top Row: Pastel System Icon + Title + Selection / Quick Actions */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${sysMeta.badgeBgClass} ${sysMeta.iconColorClass}`}
                >
                  <SysIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight leading-snug line-clamp-2">
                    {asset.assetDescription || asset.assetCode}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {asset.assetCode}
                    </span>
                    {asset.sfg20Tier === 'Statutory' && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="font-sans text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          Statutory
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div
                className="flex items-center gap-1 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {onCompletePpm && (
                  <button
                    type="button"
                    onClick={() => onCompletePpm(asset)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition cursor-pointer"
                    title="Complete / Sign Off PPM"
                    aria-label={`Complete PPM for ${asset.assetCode}`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
                {onOpenAsset360 && (
                  <button
                    type="button"
                    onClick={() => onOpenAsset360(asset)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-1.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="Open Asset 360 Overview"
                    aria-label={`Open Asset 360 for ${asset.assetCode}`}
                  >
                    360°
                  </button>
                )}
                {onOpenQRSticker && (
                  <button
                    type="button"
                    onClick={() => onOpenQRSticker(asset)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="QR Passport Sticker"
                    aria-label={`Open QR sticker for ${asset.assetCode}`}
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEditAsset(asset)}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition cursor-pointer"
                  title="Edit Asset"
                  aria-label={`Edit ${asset.assetCode}`}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggleSelect(asset.id)}
                  aria-label={`Select ${asset.assetCode}`}
                  className={`rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-blue-700 focus:ring-blue-600 cursor-pointer w-4 h-4 transition-opacity ${
                    isSelected ? 'opacity-100' : 'opacity-40 group-hover:opacity-100'
                  }`}
                />
              </div>
            </div>

            {/* Quiet Location Line */}
            <div className="space-y-1.5">
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {asset.building || 'General Campus'}
                {asset.location ? ` · ${asset.location}` : ''}
              </div>
              {activeCallout && (
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span className="truncate">Open fault · {activeCallout.referenceNumber}</span>
                </div>
              )}
            </div>

            {/* Bottom Row: Single Clear Traffic-Light Status Pill + Next Service Date */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusPill.className}`}
              >
                {statusPill.label}
              </span>

              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                <span>
                  {hasValidDue ? `Next Service: ${formatDateUk(due)}` : 'Not scheduled'}
                </span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
