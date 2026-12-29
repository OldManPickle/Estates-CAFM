import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileCheck2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { getDocumentExpiryStatus } from '../../services/documentVaultService';
import { ComplianceRing } from './HomeDashboardCharts';

export interface BuildingHealthSummary {
  building: string;
  assetCount: number;
  scheduledCount: number;
  overdueCount: number;
  compliancePct: number;
  openJobsCount: number;
  certAttentionCount: number;
  activeRegimeCount: number;
}

export function computeBuildingHealthSummaries(params: {
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  ppmRegimes?: AssetPpmRegime[];
  todayIso?: string;
}): BuildingHealthSummary[] {
  const {
    assets,
    callouts,
    reactiveJobs = [],
    documents = [],
    ppmRegimes = [],
    todayIso = new Date().toISOString().split('T')[0],
  } = params;

  const physicalAssets = assets.filter((a) => !a.isVirtualParent);
  const assetBuildingMap = new Map<string, string>();
  const buckets = new Map<
    string,
    {
      assetCount: number;
      scheduledCount: number;
      overdueCount: number;
      openJobsCount: number;
      certAttentionCount: number;
      activeRegimeCount: number;
    }
  >();

  const ensureBucket = (name: string) => {
    let b = buckets.get(name);
    if (!b) {
      b = {
        assetCount: 0,
        scheduledCount: 0,
        overdueCount: 0,
        openJobsCount: 0,
        certAttentionCount: 0,
        activeRegimeCount: 0,
      };
      buckets.set(name, b);
    }
    return b;
  };

  for (const asset of physicalAssets) {
    const bName = asset.building?.trim() || 'General Campus';
    assetBuildingMap.set(asset.id, bName);
    const bucket = ensureBucket(bName);
    bucket.assetCount += 1;
    const due = (asset.nextDueDate || '').trim();
    if (due && due !== 'Unscheduled' && /^\d{4}-\d{2}-\d{2}$/.test(due)) {
      bucket.scheduledCount += 1;
      if (due < todayIso) {
        bucket.overdueCount += 1;
      }
    }
  }

  for (const regime of ppmRegimes) {
    if (!regime.active) continue;
    const bName = assetBuildingMap.get(regime.assetId);
    if (bName) {
      ensureBucket(bName).activeRegimeCount += 1;
    }
  }

  const seenCalloutIds = new Set<string>();
  for (const c of callouts) {
    if (c.status === 'closed') continue;
    seenCalloutIds.add(c.id);
    const bName = (c.assetId && assetBuildingMap.get(c.assetId)) || c.building?.trim();
    if (bName && buckets.has(bName)) {
      buckets.get(bName)!.openJobsCount += 1;
    }
  }

  for (const job of reactiveJobs) {
    if (job.status === 'completed') continue;
    if (job.id.startsWith('callout-') && seenCalloutIds.has(job.id.slice('callout-'.length))) {
      continue;
    }
    const bName = (job.assetId && assetBuildingMap.get(job.assetId)) || job.site?.trim();
    if (bName && buckets.has(bName)) {
      buckets.get(bName)!.openJobsCount += 1;
    }
  }

  for (const doc of documents) {
    const expiry = getDocumentExpiryStatus(doc.expiryDate);
    if (expiry !== 'expired' && expiry !== 'expiring_30d') continue;
    const bName = (doc.assetId && assetBuildingMap.get(doc.assetId)) || doc.building?.trim();
    if (bName && buckets.has(bName)) {
      buckets.get(bName)!.certAttentionCount += 1;
    }
  }

  return Array.from(buckets.entries())
    .map(([building, data]) => {
      const onTime = Math.max(0, data.scheduledCount - data.overdueCount);
      const compliancePct =
        data.scheduledCount > 0 ? Math.round((onTime / data.scheduledCount) * 100) : 100;
      return {
        building,
        ...data,
        compliancePct,
      };
    })
    .sort((a, b) => {
      if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
      if (b.openJobsCount !== a.openJobsCount) return b.openJobsCount - a.openJobsCount;
      return b.assetCount - a.assetCount;
    });
}

interface BuildingHealthGridProps {
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  ppmRegimes?: AssetPpmRegime[];
  selectedBuilding: string;
  onSelectBuilding: (building: string) => void;
  onOpenSiteCommercialView?: (building: string) => void;
}

export const BuildingHealthGrid: React.FC<BuildingHealthGridProps> = ({
  assets,
  callouts,
  reactiveJobs = [],
  documents = [],
  ppmRegimes = [],
  selectedBuilding,
  onSelectBuilding,
  onOpenSiteCommercialView,
}) => {
  const summaries = useMemo(
    () =>
      computeBuildingHealthSummaries({
        assets,
        callouts,
        reactiveJobs,
        documents,
        ppmRegimes,
      }),
    [assets, callouts, documents, ppmRegimes, reactiveJobs]
  );

  if (summaries.length <= 1) return null;

  const visibleCards = summaries.slice(0, 6);

  return (
    <section id="home-building-health-grid" aria-label="Estate building health overview" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Estate Building Health
          </h2>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
            ({summaries.length} sites)
          </span>
        </div>

        {selectedBuilding !== 'ALL' && (
          <div className="flex items-center gap-2 flex-wrap">
            {onOpenSiteCommercialView && (
              <button
                type="button"
                onClick={() => onOpenSiteCommercialView(selectedBuilding)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
              >
                <span>Quotes &amp; POs</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectBuilding('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span>Scoped: {selectedBuilding}</span>
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {visibleCards.map((item) => {
          const isSelected = selectedBuilding === item.building;
          const isAllClear =
            item.overdueCount === 0 && item.openJobsCount === 0 && item.certAttentionCount === 0;

          return (
            <button
              key={item.building}
              type="button"
              onClick={() => onSelectBuilding(isSelected ? 'ALL' : item.building)}
              className={`cafm-card-lift text-left rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-teal-50/40 dark:bg-teal-950/30 border-teal-600 dark:border-teal-400 ring-2 ring-teal-500/20'
                  : 'cafm-surface-card hover:border-slate-300 dark:hover:border-slate-600'
              }`}
              title={`Click to ${isSelected ? 'clear filter' : `filter Home Overview to ${item.building}`}`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {item.building}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {item.assetCount} asset{item.assetCount === 1 ? '' : 's'}
                    {item.activeRegimeCount > 0 ? ` · ${item.activeRegimeCount} regimes` : ''}
                  </div>
                </div>
                <ComplianceRing percent={item.compliancePct} size={44} strokeWidth={4.5} />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-medium">
                {isAllClear ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>All clear</span>
                  </span>
                ) : (
                  <>
                    {item.overdueCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold font-mono tabular-nums">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{item.overdueCount} overdue</span>
                      </span>
                    )}
                    {item.openJobsCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold font-mono tabular-nums">
                        <Wrench className="w-3 h-3 shrink-0" />
                        <span>{item.openJobsCount} open</span>
                      </span>
                    )}
                    {item.certAttentionCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-semibold font-mono tabular-nums">
                        <FileCheck2 className="w-3 h-3 shrink-0" />
                        <span>{item.certAttentionCount} cert</span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
