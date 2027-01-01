import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GitBranch,
  Layers,
  Plus,
  Presentation,
  Receipt,
  ShieldAlert,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  ManagedTeamMember,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import type { ActionInboxSummary } from '../../utils/actionInboxEngine';
import {
  getDocumentExpiryStatus,
  summarizeDocumentCompliance,
} from '../../services/documentVaultService';
import { computeBuildingHealthSummaries } from './BuildingHealthGrid';
import { ComplianceRing } from './ComplianceRing';
import { MorningTriageQueue } from './MorningTriageQueue';
import { getSystemVisualMeta } from '../../utils/visualSystemIcons';
import { formatDateUk } from '../ppm/ppmScheduleTypes';
import type { WorkspaceViewId } from './HomeOverviewView';

export type ModulePipelineTarget = 'reactive' | 'ppm' | 'commercial' | 'vault' | 'gate' | 'assets';

export interface VisualHomeOverviewProps {
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  purchaseOrdersCount?: number;
  contractorVisitsCount?: number;
  teamMembers?: ManagedTeamMember[];
  morningTriageSummary?: ActionInboxSummary;
  canManageJobs?: boolean;
  canApprovePo?: boolean;
  selectedBuilding: string;
  onSelectBuilding: (building: string) => void;
  ppmSlaMetrics: {
    scheduledCount: number;
    onTimeCount: number;
    overdueCount: number;
    dueSoonCount: number;
    onTimePct: number;
    status: 'met' | 'near' | 'below';
  };
  slaTargetPct: number;
  overdueItems: AssetItem[];
  dueSoonItems: AssetItem[];
  openCallouts: CalloutRecord[];
  onNavigateView: (view: WorkspaceViewId) => void;
  onOpenModulePipeline?: (target: ModulePipelineTarget) => void;
  onSwitchToWorkQueue: () => void;
  onSwitchToInsights: () => void;
  onFilterOverdueInRegister: () => void;
  onFilterBuildingInRegister: (building: string) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onCompletePpmAsset: (asset: AssetItem, regime?: AssetPpmRegime) => void;
  onOpenCalloutDetail: (callout: CalloutRecord) => void;
  onOpenNewAsset: () => void;
  onOpenNewCallout: () => void;
  onOpenEmergencyDirectory: () => void;
  onExportPdf: () => void;
  onOpenBoardPack?: () => void;
  onOpenUserGuide: () => void;
  onOpenSiteCommercialView?: (building: string) => void;
  onAssignReactiveJob?: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void> | void;
  onOpenReactiveJob?: (job: ReactiveBreakdownJob) => void;
  onApprovePo?: (po: PurchaseOrderRecord) => Promise<void> | void;
  onInspectPo?: (po: PurchaseOrderRecord) => void;
  onOpenContractorReviewQueue?: () => void;
  onSendRenewalLink?: (contractor: ContractorSupplier) => void;
  onOpenDocumentVault?: (doc?: ComplianceDocument) => void;
}

interface AttentionCardItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  subtitle: string;
  actionLabel: string;
  kind: 'overdue_ppm' | 'fault' | 'due_ppm' | 'cert';
  assetSystem?: string;
  assetDescription?: string;
  onPrimaryAction: () => void;
  onOpenDetail: () => void;
}

export const VisualHomeOverview: React.FC<VisualHomeOverviewProps> = ({
  assets,
  ppmRegimes = [],
  callouts,
  reactiveJobs = [],
  documents = [],
  purchaseOrdersCount = 0,
  contractorVisitsCount = 0,
  teamMembers = [],
  morningTriageSummary,
  canManageJobs = false,
  canApprovePo = false,
  selectedBuilding,
  onSelectBuilding,
  ppmSlaMetrics,
  slaTargetPct,
  overdueItems,
  dueSoonItems,
  openCallouts,
  onNavigateView,
  onOpenModulePipeline,
  onSwitchToWorkQueue,
  onSwitchToInsights,
  onFilterOverdueInRegister,
  onFilterBuildingInRegister,
  onOpenAssetPassport,
  onCompletePpmAsset,
  onOpenCalloutDetail,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenEmergencyDirectory,
  onExportPdf,
  onOpenBoardPack,
  onOpenUserGuide,
  onOpenSiteCommercialView,
  onAssignReactiveJob,
  onOpenReactiveJob,
  onApprovePo,
  onInspectPo,
  onOpenContractorReviewQueue,
  onSendRenewalLink,
  onOpenDocumentVault,
}) => {
  const [showAllBuildings, setShowAllBuildings] = useState(false);

  // Scoped documents for Expiring Certs tile & attention cards
  const scopedDocuments = useMemo(() => {
    if (selectedBuilding === 'ALL') return documents;
    return documents.filter(
      (doc) => !doc.building || doc.building.trim() === selectedBuilding
    );
  }, [documents, selectedBuilding]);

  const docStats = useMemo(
    () => summarizeDocumentCompliance(scopedDocuments),
    [scopedDocuments]
  );

  const expiringCertsCount = docStats.expiredCount + docStats.expiring30Count;

  // Deduplicated open reactive faults + callouts count in current scope
  const openFaultsStats = useMemo(() => {
    const seenCalloutIds = new Set<string>();
    let total = 0;
    let highPriority = 0;

    for (const c of openCallouts) {
      seenCalloutIds.add(c.id);
      total += 1;
      if (c.priority === 'Emergency' || c.priority === 'Urgent') {
        highPriority += 1;
      }
    }

    for (const job of reactiveJobs) {
      if (job.status === 'completed') continue;
      if (job.id.startsWith('callout-') && seenCalloutIds.has(job.id.slice('callout-'.length))) {
        continue;
      }
      if (
        selectedBuilding !== 'ALL' &&
        (job.site?.trim() || 'General Campus') !== selectedBuilding
      ) {
        continue;
      }
      total += 1;
      if (job.urgency === 'Emergency' || job.urgency === 'Urgent') {
        highPriority += 1;
      }
    }

    return { total, highPriority };
  }, [openCallouts, reactiveJobs, selectedBuilding]);

  // Building health summaries (campus-wide so users can visually compare & click any building)
  const buildingSummaries = useMemo(
    () =>
      computeBuildingHealthSummaries({
        assets,
        callouts,
        reactiveJobs,
        documents,
        ppmRegimes,
      }),
    [assets, callouts, reactiveJobs, documents, ppmRegimes]
  );

  const visibleBuildings = showAllBuildings
    ? buildingSummaries
    : buildingSummaries.slice(0, 6);

  // Build calm, prioritized "Needs Attention Today" action cards (capped to 4 high-signal items)
  const { attentionItems, totalAttentionCount } = useMemo(() => {
    const items: AttentionCardItem[] = [];

    // 1. Top overdue PPMs (up to 2)
    for (const asset of overdueItems.slice(0, 2)) {
      const dueLabel = asset.nextDueDate ? formatDateUk(asset.nextDueDate) : 'Overdue';
      items.push({
        id: `ppm-overdue-${asset.id}`,
        severity: 'critical',
        title: `${asset.assetDescription || asset.assetCode} Overdue`,
        subtitle: `${asset.building || 'General Campus'} · ${asset.location || asset.assetCode} · Due ${dueLabel}`,
        actionLabel: 'Sign Off',
        kind: 'overdue_ppm',
        assetSystem: asset.assetSystem,
        assetDescription: asset.assetDescription,
        onPrimaryAction: () => onCompletePpmAsset(asset),
        onOpenDetail: () => onOpenAssetPassport(asset),
      });
    }

    // 2. Top open emergency / urgent callouts (up to 2)
    for (const callout of openCallouts.slice(0, 2)) {
      items.push({
        id: `callout-${callout.id}`,
        severity: callout.priority === 'Emergency' ? 'critical' : 'warning',
        title: callout.issueDescription || callout.assetDescription || `Callout ${callout.referenceNumber}`,
        subtitle: `${callout.building || 'General Campus'} · ${callout.location || callout.assetCode}`,
        actionLabel: 'Open Job',
        kind: 'fault',
        assetSystem: callout.assetDescription,
        assetDescription: callout.issueDescription,
        onPrimaryAction: () => onOpenCalloutDetail(callout),
        onOpenDetail: () => onOpenCalloutDetail(callout),
      });
    }

    // 3. Upcoming due-soon PPMs if slots remain
    if (items.length < 4) {
      for (const asset of dueSoonItems.slice(0, 4 - items.length)) {
        const dueLabel = asset.nextDueDate ? formatDateUk(asset.nextDueDate) : 'Due soon';
        items.push({
          id: `ppm-soon-${asset.id}`,
          severity: 'warning',
          title: `${asset.assetDescription || asset.assetCode} Due`,
          subtitle: `${asset.building || 'General Campus'} · ${asset.location || asset.assetCode} · ${dueLabel}`,
          actionLabel: 'Log Test',
          kind: 'due_ppm',
          assetSystem: asset.assetSystem,
          assetDescription: asset.assetDescription,
          onPrimaryAction: () => onCompletePpmAsset(asset),
          onOpenDetail: () => onOpenAssetPassport(asset),
        });
      }
    }

    // 4. Expired / expiring certificates if slots remain
    if (items.length < 4) {
      const attentionDocs = scopedDocuments.filter((doc) => {
        const st = getDocumentExpiryStatus(doc.expiryDate);
        return st === 'expired' || st === 'expiring_30d';
      });
      for (const doc of attentionDocs.slice(0, 4 - items.length)) {
        const isExpired = getDocumentExpiryStatus(doc.expiryDate) === 'expired';
        items.push({
          id: `cert-${doc.id}`,
          severity: isExpired ? 'critical' : 'info',
          title: `${doc.title || doc.category} ${isExpired ? 'Expired' : 'Expiring Soon'}`,
          subtitle: `${doc.building || 'Portfolio-wide'} · ${doc.expiryDate ? formatDateUk(doc.expiryDate) : 'Review in Vault'}`,
          actionLabel: 'Renew',
          kind: 'cert',
          onPrimaryAction: () => onNavigateView('document-vault'),
          onOpenDetail: () => onNavigateView('document-vault'),
        });
      }
    }

    const total =
      overdueItems.length + openFaultsStats.total + expiringCertsCount;

    return {
      attentionItems: items.slice(0, 4),
      totalAttentionCount: Math.max(items.length, total),
    };
  }, [
    dueSoonItems,
    expiringCertsCount,
    onCompletePpmAsset,
    onNavigateView,
    onOpenAssetPassport,
    onOpenCalloutDetail,
    openCallouts,
    openFaultsStats.total,
    overdueItems,
    scopedDocuments,
  ]);

  const complianceBadge =
    ppmSlaMetrics.status === 'met'
      ? {
          label: `On target · ${slaTargetPct}% SLA`,
          className:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
        }
      : ppmSlaMetrics.status === 'near'
      ? {
          label: `Near ${slaTargetPct}% target`,
          className:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
        }
      : {
          label: `Below ${slaTargetPct}% target`,
          className:
            'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
        };

  return (
    <div id="visual-home-overview" className="space-y-6">
      {/* Row 1: 4 Spacious Visual KPI Tiles */}
      <section
        aria-label="Key estate health metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5"
      >
        {/* Tile 1: Compliance Health Ring */}
        <button
          id="home-kpi-compliance-health"
          type="button"
          onClick={onSwitchToInsights}
          className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-5 sm:p-6 shadow-2xs hover:shadow-sm transition-all cursor-pointer flex items-center gap-4 sm:gap-5"
          title="View detailed compliance charts & SLA breakdown"
        >
          <ComplianceRing
            percent={Math.round(ppmSlaMetrics.onTimePct)}
            size={66}
            strokeWidth={6}
          />
          <div className="min-w-0 space-y-1.5">
            <div className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Compliance Health
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${complianceBadge.className}`}
            >
              <TrendingUp className="w-3 h-3 shrink-0" />
              <span>{complianceBadge.label}</span>
            </span>
          </div>
        </button>

        {/* Tile 2: Overdue PPMs */}
        <button
          id="home-kpi-overdue-ppms"
          type="button"
          onClick={
            ppmSlaMetrics.overdueCount > 0
              ? onFilterOverdueInRegister
              : () => onNavigateView('ppm-schedule')
          }
          className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-5 sm:p-6 shadow-2xs hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
          title="Review overdue PPM schedules"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
              {ppmSlaMetrics.overdueCount}
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                ppmSlaMetrics.overdueCount > 0
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200/80 dark:border-rose-800/70 text-rose-600 dark:text-rose-400'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {ppmSlaMetrics.overdueCount > 0 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Overdue PPMs
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {ppmSlaMetrics.overdueCount > 0
                ? 'Requires attention'
                : 'All schedules on time'}
            </div>
          </div>
        </button>

        {/* Tile 3: Open Faults */}
        <button
          id="home-kpi-open-faults"
          type="button"
          onClick={() => onNavigateView('reactive')}
          className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-5 sm:p-6 shadow-2xs hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
          title="Open Reactive Faults & Breakdowns"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
              {openFaultsStats.total}
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                openFaultsStats.highPriority > 0
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-800/70 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Open Faults
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {openFaultsStats.highPriority > 0
                ? `${openFaultsStats.highPriority} high priority`
                : openFaultsStats.total > 0
                ? 'All routine priority'
                : 'No open breakdowns'}
            </div>
          </div>
        </button>

        {/* Tile 4: Expiring Certs */}
        <button
          id="home-kpi-expiring-certs"
          type="button"
          onClick={() => onNavigateView('document-vault')}
          className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-5 sm:p-6 shadow-2xs hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
          title="Review statutory certificates in Document Vault"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
              {expiringCertsCount}
            </span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border bg-blue-50 dark:bg-blue-950/60 border-blue-200/80 dark:border-blue-800/70 text-blue-600 dark:text-blue-400">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Expiring Certs
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {docStats.expiredCount > 0
                ? `${docStats.expiredCount} expired · Next 30 days`
                : expiringCertsCount > 0
                ? 'Next 30 days'
                : docStats.total > 0
                ? `All ${docStats.total} certs valid`
                : 'Open Certificate Vault'}
            </div>
          </div>
        </button>
      </section>

      {/* Row 1.5: Inline "Needs Your Action Today" Morning Triage Queue */}
      {morningTriageSummary && (
        <MorningTriageQueue
          summary={morningTriageSummary}
          teamMembers={teamMembers}
          selectedBuilding={selectedBuilding}
          canManageJobs={canManageJobs}
          canApprovePo={canApprovePo}
          onAssignReactiveJob={onAssignReactiveJob}
          onOpenReactiveJob={onOpenReactiveJob}
          onCompletePpm={onCompletePpmAsset}
          onOpenAssetPassport={onOpenAssetPassport}
          onApprovePo={onApprovePo}
          onInspectPo={onInspectPo}
          onOpenContractorReviewQueue={onOpenContractorReviewQueue}
          onSendRenewalLink={onSendRenewalLink}
          onOpenDocumentVault={onOpenDocumentVault}
        />
      )}

      {/* Row 1.75: Site-Wide Visual Lifecycle Pipelines Launchpad */}
      {onOpenModulePipeline && (
        <section
          id="home-visual-pipelines-strip"
          aria-label="Site-wide visual lifecycle pipelines"
          className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#111827] dark:bg-teal-600 text-white flex items-center justify-center shrink-0">
                <GitBranch className="w-3.5 h-3.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#111827] dark:text-white tracking-tight">
                  Site-Wide Visual Lifecycle Pipelines
                </h2>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  Jump directly into step-by-step milestone tracking for single &amp; grouped assets across every module
                </p>
              </div>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 px-2 py-0.5 rounded-full">
              All 6 Live Modules Connected
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
            {(
              [
                {
                  id: 'reactive' as const,
                  title: 'Reactive & Callouts',
                  stages: '7 Stages',
                  count: openCallouts.length + reactiveJobs.filter((j) => j.status !== 'completed').length,
                  hasAlert: openCallouts.length > 0,
                },
                {
                  id: 'ppm' as const,
                  title: 'SFG20 PPM Schedule',
                  stages: '6 Stages · Groups',
                  count: assets.filter((a) => !a.isVirtualParent).length,
                  hasAlert: overdueItems.length > 0,
                },
                {
                  id: 'commercial' as const,
                  title: 'Quotes & POs',
                  stages: '6 Stages · Split POs',
                  count: purchaseOrdersCount,
                  hasAlert: false,
                },
                {
                  id: 'vault' as const,
                  title: 'Compliance Vault',
                  stages: '5 Stages · Certs',
                  count: docStats.total,
                  hasAlert: docStats.expiredCount > 0 || expiringCertsCount > 0,
                },
                {
                  id: 'gate' as const,
                  title: 'Contractors & Gate',
                  stages: '5 Stages · PTW',
                  count: contractorVisitsCount,
                  hasAlert: false,
                },
                {
                  id: 'assets' as const,
                  title: 'Assets & Groups',
                  stages: '5 Stages · Lifespan',
                  count: assets.filter((a) => !a.isVirtualParent).length,
                  hasAlert: overdueItems.length > 0,
                },
              ]
            ).map((tile) => (
              <button
                key={tile.id}
                id={`home-pipeline-tile-${tile.id}`}
                type="button"
                onClick={() => onOpenModulePipeline(tile.id)}
                className="group text-left rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA]/70 dark:bg-slate-950/60 hover:bg-white dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 p-3 transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-semibold text-[#6B7280] dark:text-slate-400">
                    {tile.stages}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      tile.hasAlert ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#111827] dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors leading-snug">
                    {tile.title}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#6B7280] dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#111827] dark:text-slate-200 tabular-nums">
                      {tile.count}
                    </span>
                    <ArrowRight className="w-3 h-3 text-slate-400 group-hover:translate-x-0.5 group-hover:text-[#111827] dark:group-hover:text-white transition-all" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Row 2: Visual Building Health Grid (Left) + Needs Attention Today Action Feed (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left: Campus Building Health */}
        <section
          id="home-visual-building-health"
          aria-label="Campus building health"
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Campus Building Health
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time compliance score and active job summary
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {selectedBuilding !== 'ALL' && (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectBuilding('ALL')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition cursor-pointer"
                  >
                    <span>{selectedBuilding}</span>
                    <X className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onFilterBuildingInRegister(selectedBuilding)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition cursor-pointer"
                  >
                    <span>Open Register</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  {onOpenSiteCommercialView && (
                    <button
                      type="button"
                      id="visual-home-site-commercial-btn"
                      onClick={() => onOpenSiteCommercialView(selectedBuilding)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6] transition cursor-pointer"
                    >
                      <span>Quotes &amp; POs</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {buildingSummaries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  No buildings logged yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add your first building asset to see live compliance rings here.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewAsset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Asset</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {visibleBuildings.map((item) => {
                  const isSelected = selectedBuilding === item.building;
                  return (
                    <button
                      key={item.building}
                      type="button"
                      onClick={() => onSelectBuilding(isSelected ? 'ALL' : item.building)}
                      className={`group text-left rounded-xl p-4 sm:p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                        isSelected
                          ? 'bg-blue-50/40 dark:bg-blue-950/30 border-blue-500 dark:border-blue-400 ring-2 ring-blue-500/15'
                          : 'bg-white dark:bg-slate-900/60 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs'
                      }`}
                      title={`Click to ${isSelected ? 'clear filter' : `focus overview on ${item.building}`}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-blue-100/80 dark:bg-blue-900/60 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
                              {item.building}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.overdueCount > 0
                                ? `${item.overdueCount} overdue PPM${item.overdueCount === 1 ? '' : 's'}`
                                : 'Statutory compliant'}
                            </div>
                          </div>
                        </div>

                        <ComplianceRing
                          percent={item.compliancePct}
                          size={50}
                          strokeWidth={4.5}
                        />
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                            <Layers className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>
                              {item.assetCount} {item.assetCount === 1 ? 'Asset' : 'Assets'}
                            </span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold font-mono tabular-nums ${
                              item.openJobsCount > 0
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60'
                                : 'bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <AlertTriangle
                              className={`w-3 h-3 shrink-0 ${
                                item.openJobsCount > 0
                                  ? 'text-amber-500'
                                  : 'text-slate-400'
                              }`}
                            />
                            <span>
                              {item.openJobsCount} Open {item.openJobsCount === 1 ? 'Job' : 'Jobs'}
                            </span>
                          </span>
                        </div>

                        <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {buildingSummaries.length > 6 && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllBuildings((prev) => !prev)}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    {showAllBuildings
                      ? 'Show fewer buildings'
                      : `Show all ${buildingSummaries.length} buildings`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Right: Needs Attention Today */}
        <section
          id="home-visual-needs-attention"
          aria-label="Needs attention today"
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Needs Attention Today
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Highest-priority actions across your estate
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold font-mono tabular-nums bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700 shrink-0">
              {totalAttentionCount} {totalAttentionCount === 1 ? 'item' : 'items'}
            </span>
          </div>

          {attentionItems.length === 0 ? (
            <div className="rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 p-6 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                All caught up!
              </div>
              <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
                Zero overdue PPMs, open breakdowns, or expiring certificates right now.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {attentionItems.map((item) => {
                const sysMeta =
                  item.kind === 'cert'
                    ? null
                    : getSystemVisualMeta(item.assetSystem, item.assetDescription);
                const SysIcon = sysMeta ? sysMeta.icon : FileCheck2;

                const stripeClass =
                  item.severity === 'critical'
                    ? 'border-l-rose-500'
                    : item.severity === 'warning'
                    ? 'border-l-amber-400'
                    : 'border-l-blue-500';

                const iconCircleClass =
                  item.kind === 'cert'
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200/70 dark:border-blue-800/60'
                    : item.severity === 'critical'
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/60'
                    : sysMeta
                    ? `${sysMeta.badgeBgClass} ${sysMeta.iconColorClass}`
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200/70';

                return (
                  <div
                    key={item.id}
                    onClick={item.onOpenDetail}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        item.onOpenDetail();
                      }
                    }}
                    className={`group rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800 border-l-4 ${stripeClass} p-3.5 sm:p-4 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${iconCircleClass}`}
                      >
                        <SysIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug truncate">
                          {item.title}
                        </div>
                        <div className="inline-flex max-w-full items-center px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                          <span className="truncate">{item.subtitle}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        item.onPrimaryAction();
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-900 hover:text-white dark:hover:bg-blue-600 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                    >
                      {item.actionLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer quick actions */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSwitchToWorkQueue}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition cursor-pointer"
            >
              <span>Open full Work Queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenNewAsset}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Asset</span>
              </button>
              <button
                type="button"
                onClick={onOpenNewCallout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition cursor-pointer shadow-2xs"
              >
                <Plus className="w-3 h-3" />
                <span>Report Fault</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Quiet Quick-Access Strip (All Secondary Modules 1 Click Away Without Cluttering Top of Screen) */}
      <section
        aria-label="Quick module shortcuts"
        className="flex flex-wrap items-center justify-between gap-2 pt-1"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="home-document-vault-btn"
            type="button"
            onClick={() => onNavigateView('document-vault')}
            className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>Certificate Vault</span>
          </button>

          <button
            id="home-job-costing-btn"
            type="button"
            onClick={() => onNavigateView('job-costing')}
            className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Job Costing &amp; POs</span>
          </button>

          <button
            id="home-audit-trail-btn"
            type="button"
            onClick={() => onNavigateView('audit-trail')}
            className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span>Audit Trail</span>
          </button>

          {onOpenBoardPack && (
            <button
              id="home-board-pack-quick-btn"
              type="button"
              onClick={onOpenBoardPack}
              className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold text-orange-800 dark:text-orange-200 bg-orange-50/90 dark:bg-orange-950/50 hover:bg-orange-100 dark:hover:bg-orange-900/60 border border-orange-200 dark:border-orange-800/80 transition-colors cursor-pointer whitespace-nowrap"
              title="Create or present Monthly Governor / Board Compliance Pack (Admins)"
            >
              <Presentation className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
              <span>Board Pack</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Export PDF Report</span>
          </button>

          <button
            type="button"
            onClick={onOpenUserGuide}
            className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Quick Guide</span>
          </button>
        </div>

        <button
          id="home-emergency-dir-btn"
          type="button"
          onClick={onOpenEmergencyDirectory}
          className="inline-flex h-8 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 hover:text-rose-800 dark:hover:text-rose-200 bg-rose-50/80 dark:bg-rose-950/40 hover:bg-rose-100/80 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-800/80 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>24/7 Emergency</span>
        </button>
      </section>
    </div>
  );
};
