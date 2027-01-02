import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Flame,
  GitBranch,
  LogOut,
  Plus,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {
  AssetItem,
  AssetNameAliasRule,
  ComplianceDocument,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  ExplicitAssetGroup,
  PermitToWorkRecord,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  PERMIT_TYPE_META,
  buildEmergencyMusterRollCsv,
  computeFireWatchState,
  computeVisitDurationMinutes,
  exportEmergencyMusterRollPdf,
  formatDurationHm,
  generatePermitToWorkPdf,
  getPermitStatusMeta,
} from '../../utils/permitToWorkEngine';
import { DigitalPermitDrawer } from './DigitalPermitDrawer';
import { ReceptionQrKioskModal } from './ReceptionQrKioskModal';
import {
  VisualLifecyclePipeline,
  exportGenericPipelineCsv,
} from '../shared/VisualLifecyclePipeline';
import {
  CONTRACTOR_GATE_STAGES,
  buildContractorAccessPipeline,
  type ContractorGatePipelineMeta,
} from '../../utils/siteWideVisualPipelines';
import type { ResolvedWorkspaceBranding } from '../../utils/companyBranding';

export interface PermitsAndGateViewProps {
  orgId: string;
  companyName: string;
  companyCode?: string;
  companyBranding?: ResolvedWorkspaceBranding;
  currentUserName: string;
  canEdit: boolean;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  reactiveJobs: ReactiveBreakdownJob[];
  purchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
  permits: PermitToWorkRecord[];
  visits: ContractorSiteVisitRecord[];
  initialTab?: DeskTab;
  onSavePermit: (permit: PermitToWorkRecord, autoFileDoc?: ComplianceDocument) => Promise<void> | void;
  onSaveVisit: (visit: ContractorSiteVisitRecord) => Promise<void> | void;
  onSignOutVisit: (visit: ContractorSiteVisitRecord) => Promise<void> | void;
  onSendRenewalLink?: (contractor: ContractorSupplier | null, contractorName: string) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  onOpenPoModal?: (po: PurchaseOrderRecord) => void;
  onOpenDocumentVault?: () => void;
  onOpenOnSiteLedger?: () => void;
}

export type DeskTab = 'pipeline' | 'live_gate' | 'active_permits' | 'history';

export const PermitsAndGateView: React.FC<PermitsAndGateViewProps> = ({
  orgId,
  companyName,
  companyCode,
  companyBranding,
  currentUserName,
  canEdit,
  contractors,
  assets,
  explicitGroups = [],
  aliasRules = [],
  reactiveJobs,
  purchaseOrders,
  documents,
  permits,
  visits,
  initialTab,
  onSavePermit,
  onSaveVisit,
  onSignOutVisit,
  onSendRenewalLink,
  onOpenAssetPassport,
  onOpenContractorPassport,
  onOpenPoModal,
  onOpenDocumentVault,
  onOpenOnSiteLedger,
}) => {
  const [activeTab, setActiveTab] = useState<DeskTab>(initialTab || 'live_gate');
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on_site' | 'blocked' | 'signed_out'>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const gatePipelineData = useMemo(
    () =>
      buildContractorAccessPipeline({
        visits,
        permits,
        contractors,
        purchaseOrders,
        assets,
        explicitGroups,
        aliasRules,
        now: nowTick,
      }),
    [visits, permits, contractors, purchaseOrders, assets, explicitGroups, aliasRules, nowTick]
  );

  // Drawers & Modals
  const [isPermitDrawerOpen, setIsPermitDrawerOpen] = useState(false);
  const [selectedPermit, setSelectedPermit] = useState<PermitToWorkRecord | null>(null);
  const [isKioskOpen, setIsKioskOpen] = useState(false);

  // Admin Gate Override Modal State
  const [overrideVisit, setOverrideVisit] = useState<ContractorSiteVisitRecord | null>(null);
  const [overrideReason, setOverrideReason] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const permitById = useMemo(() => new Map(permits.map((p) => [p.id, p])), [permits]);
  const contractorById = useMemo(() => new Map(contractors.map((c) => [c.id, c])), [contractors]);
  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    for (const v of visits) if (v.building) set.add(v.building);
    for (const p of permits) if (p.building) set.add(p.building);
    return Array.from(set).sort();
  }, [visits, permits]);

  // Live KPI metrics
  const kpis = useMemo(() => {
    const onSiteVisits = visits.filter((v) => v.gateStatus === 'on_site');
    const blockedVisits = visits.filter((v) => v.gateStatus === 'blocked');
    const activePermits = permits.filter((p) => p.status === 'active' || p.status === 'fire_watch');
    const fireWatchPermits = permits.filter(
      (p) => p.status === 'fire_watch' && computeFireWatchState(p, nowTick).isActive
    );
    const soonestFireWatch = fireWatchPermits.length
      ? computeFireWatchState(fireWatchPermits[0], nowTick)
      : null;

    return {
      onSiteCount: onSiteVisits.length,
      activePermitsCount: activePermits.length,
      blockedCount: blockedVisits.length,
      blockedSample: blockedVisits[0]?.contractorName,
      fireWatchCount: fireWatchPermits.length,
      fireWatchRemaining: soonestFireWatch?.remainingFormatted || null,
      fireWatchLocation: fireWatchPermits[0]?.building || null,
      closedHistoryCount:
        permits.filter((p) => p.status === 'closed' || p.status === 'suspended' || p.status === 'expired').length +
        visits.filter((v) => v.gateStatus === 'signed_out').length,
    };
  }, [visits, permits, nowTick]);

  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visits
      .filter((v) => {
        if (activeTab === 'live_gate' && statusFilter === 'all' && v.gateStatus === 'signed_out') {
          return false;
        }
        if (statusFilter !== 'all' && v.gateStatus !== statusFilter) return false;
        if (buildingFilter !== 'all' && v.building !== buildingFilter) return false;
        if (!q) return true;
        return [
          v.contractorName,
          v.engineerName,
          v.badgeCode,
          v.assetCode,
          v.reactiveJobRef,
          v.permitNumber,
          v.building,
          v.purpose,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        // Blocked exceptions first, then on-site newest first
        const rank = { blocked: 0, on_site: 1, signed_out: 2 };
        if (rank[a.gateStatus] !== rank[b.gateStatus]) {
          return rank[a.gateStatus] - rank[b.gateStatus];
        }
        return (b.signedInAt || '').localeCompare(a.signedInAt || '');
      });
  }, [visits, activeTab, statusFilter, buildingFilter, searchQuery]);

  const activePermitsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return permits
      .filter((p) => p.status === 'active' || p.status === 'fire_watch')
      .filter((p) => (buildingFilter === 'all' ? true : p.building === buildingFilter))
      .filter((p) => {
        if (!q) return true;
        return [p.permitNumber, p.title, p.contractorName, p.engineerName, p.assetCode, p.building]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
  }, [permits, buildingFilter, searchQuery]);

  const historyPermitsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return permits
      .filter((p) => p.status === 'closed' || p.status === 'suspended' || p.status === 'expired')
      .filter((p) => (buildingFilter === 'all' ? true : p.building === buildingFilter))
      .filter((p) => {
        if (!q) return true;
        return [p.permitNumber, p.title, p.contractorName, p.engineerName, p.assetCode, p.building]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [permits, buildingFilter, searchQuery]);

  const handleOpenNewPermit = () => {
    setSelectedPermit(null);
    setIsPermitDrawerOpen(true);
  };

  const handleInspectPermit = (permit: PermitToWorkRecord) => {
    setSelectedPermit(permit);
    setIsPermitDrawerOpen(true);
  };

  const handleExportMusterCsv = () => {
    const csv = buildEmergencyMusterRollCsv(visits, permits);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${companyName.replace(/[^a-zA-Z0-9]+/g, '_')}_Contractor_Gate_Log_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToastMessage('Exported live Contractor On-Site & Emergency Muster CSV.');
  };

  const handleSavePermitWithFeedback = async (
    saved: PermitToWorkRecord,
    autoFileDoc?: ComplianceDocument
  ) => {
    await onSavePermit(saved, autoFileDoc);
    setToastMessage(
      autoFileDoc
        ? `${saved.permitNumber} saved and auto-filed into the SFG20 Compliance Document Vault.`
        : `${saved.permitNumber} updated (${getPermitStatusMeta(saved.status).label}).`
    );
  };

  const handleConfirmAdminOverride = async () => {
    if (!overrideVisit || overrideReason.trim().length < 8) return;
    const nowIso = new Date().toISOString();
    const updated: ContractorSiteVisitRecord = {
      ...overrideVisit,
      gateStatus: 'on_site',
      overrideApprovedBy: currentUserName,
      overrideReason: overrideReason.trim(),
      overrideAt: nowIso,
      updatedAt: nowIso,
    };
    await onSaveVisit(updated);
    setOverrideVisit(null);
    setOverrideReason('');
    setToastMessage(
      `Admin Gate Override recorded for ${updated.contractorName} (${updated.engineerName}) and logged to immutable audit trail.`
    );
  };

  return (
    <div className="space-y-4">
      {toastMessage && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-[#111827] dark:bg-slate-800 text-white text-xs font-medium flex items-center justify-between gap-3 border border-slate-800 dark:border-slate-700"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white text-[11px] font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Command Desk Header */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-white">
              Permits-to-Work &amp; Contractor Sign-In Gate
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Gate</span>
            </span>
          </div>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Real-time UK contractor access, automated Insurance / RAMS / Asbestos verification, digital Permits-to-Work, and 60-minute Hot Works fire-watch control.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenOnSiteLedger && (
            <button
              type="button"
              id="ptw-open-onsite-ledger-btn"
              onClick={onOpenOnSiteLedger}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <span>Monthly / Yearly Log &amp; Spend</span>
            </button>
          )}

          <button
            type="button"
            id="ptw-muster-roll-pdf-btn"
            onClick={() => exportEmergencyMusterRollPdf(visits, permits, companyName)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-rose-600" />
            <span>Muster Roll PDF</span>
          </button>

          <button
            type="button"
            id="ptw-launch-kiosk-btn"
            onClick={() => setIsKioskOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>Launch Reception QR Kiosk</span>
          </button>

          {canEdit && (
            <button
              type="button"
              id="ptw-issue-new-btn"
              onClick={handleOpenNewPermit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue Permit-to-Work</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Live Exception KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('live_gate');
            setStatusFilter('on_site');
          }}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Contractors On Site Now
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              Verified
            </span>
          </div>
          <div className="text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white mt-1.5 tabular-nums">
            {kpis.onSiteCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-1">
            Live muster roll ready for evacuation
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('active_permits')}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Active Permits-to-Work
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200">
              Dual-signed
            </span>
          </div>
          <div className="text-3xl font-extrabold tracking-tight text-[#111827] dark:text-white mt-1.5 tabular-nums">
            {kpis.activePermitsCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-1">
            Hot Works, Electrical LOTO &amp; Height
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('live_gate');
            setStatusFilter('blocked');
          }}
          className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition-colors cursor-pointer ${
            kpis.blockedCount > 0
              ? 'border-rose-300 dark:border-rose-800 border-t-4 border-t-rose-600'
              : 'border-[#E5E7EB] dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Blocked at Gate
            </span>
            {kpis.blockedCount > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                Requires Action
              </span>
            )}
          </div>
          <div
            className={`text-3xl font-extrabold tracking-tight mt-1.5 tabular-nums ${
              kpis.blockedCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-[#111827] dark:text-white'
            }`}
          >
            {kpis.blockedCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-1 truncate">
            {kpis.blockedSample ? `${kpis.blockedSample} — Access Denied` : 'Zero blocked arrivals'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('active_permits')}
          className={`text-left p-4 rounded-xl bg-white dark:bg-slate-900 border transition-colors cursor-pointer ${
            kpis.fireWatchCount > 0
              ? 'border-amber-300 dark:border-amber-800 border-t-4 border-t-amber-500'
              : 'border-[#E5E7EB] dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6B7280] dark:text-slate-400">
              Hot Works Fire-Watch Active
            </span>
            {kpis.fireWatchRemaining && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono whitespace-nowrap shrink-0">
                <Flame className="w-3 h-3 text-amber-600 shrink-0" />
                <span>{kpis.fireWatchRemaining} left</span>
              </span>
            )}
          </div>
          <div
            className={`text-3xl font-extrabold tracking-tight mt-1.5 tabular-nums ${
              kpis.fireWatchCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-[#111827] dark:text-white'
            }`}
          >
            {kpis.fireWatchCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-1 truncate">
            {kpis.fireWatchLocation
              ? `${kpis.fireWatchLocation} — 60-min watch`
              : 'No active Hot Works watch'}
          </div>
        </button>
      </div>

      {/* Tabs + Filters Bar */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
        <div className="px-4 pt-3 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-6" role="tablist">
            {(
              [
                {
                  id: 'pipeline' as const,
                  label: `Visual Access Pipeline (${gatePipelineData.rows.length})`,
                },
                {
                  id: 'live_gate' as const,
                  label: `Live On-Site & Gate Log (${kpis.onSiteCount + kpis.blockedCount})`,
                },
                {
                  id: 'active_permits' as const,
                  label: `Active Permits-to-Work (${kpis.activePermitsCount})`,
                },
                {
                  id: 'history' as const,
                  label: `Permit History & Audit (${historyPermitsList.length})`,
                },
              ]
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  id={`permits-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`pb-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'border-[#111827] dark:border-teal-400 text-[#111827] dark:text-white'
                      : 'border-transparent text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
                  }`}
                >
                  {t.id === 'pipeline' && <GitBranch className="w-3.5 h-3.5" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'pipeline' ? (
          <div className="p-4">
            <VisualLifecyclePipeline<ContractorGatePipelineMeta>
              id="contractor-access-visual-pipeline"
              title="Contractor Access, Gate & Permit-to-Work Pipeline"
              subtitle="Track every contractor attendance across PLI & RAMS clearance, Reception QR Gate check-in, Hot Works fire-watch, and linked PO sign-off"
              tableHeading="All Contractor Site Visits by Stage"
              columnLabels={{
                entity: 'Visit / Work & Asset Scope',
                owner: 'Contractor & Engineer',
                paperwork: 'PLI, RAMS & PO Gate',
                value: 'PO / Time On Site',
              }}
              stageDefinitions={CONTRACTOR_GATE_STAGES}
              rows={gatePipelineData.rows}
              filterTabs={gatePipelineData.filterTabs}
              exportCsvFilename="contractor-access-pipeline.csv"
              emptyTitle="No contractor site visits match this filter"
              emptyDescription="Open the Reception QR Kiosk to record a contractor sign-in or switch to All."
              onRowAssetChipClick={(row) => {
                if (row.meta.asset && onOpenAssetPassport) {
                  onOpenAssetPassport(row.meta.asset);
                }
              }}
              onRowOwnerClick={(row) => {
                if (row.meta.contractor && onOpenContractorPassport) {
                  onOpenContractorPassport(row.meta.contractor);
                }
              }}
              onStageNodeClick={(row, node) => {
                if (node.stage === 4 && row.meta.permit) {
                  setSelectedPermit(row.meta.permit);
                  setIsPermitDrawerOpen(true);
                } else if (node.stage === 5 && row.meta.po && onOpenPoModal) {
                  onOpenPoModal(row.meta.po);
                } else if (row.meta.contractor && onOpenContractorPassport) {
                  onOpenContractorPassport(row.meta.contractor);
                }
              }}
              onNextActionClick={(row) => {
                const actionId = row.nextAction.id;
                if (actionId === 'send_renewal' && onSendRenewalLink) {
                  onSendRenewalLink(row.meta.contractor || null, row.meta.visit.contractorName);
                  return;
                }
                if (actionId === 'inspect_ptw' && row.meta.permit) {
                  setSelectedPermit(row.meta.permit);
                  setIsPermitDrawerOpen(true);
                  return;
                }
                if (actionId === 'sign_out') {
                  void onSignOutVisit(row.meta.visit);
                  return;
                }
                if (row.meta.po && onOpenPoModal) {
                  onOpenPoModal(row.meta.po);
                  return;
                }
                if (row.meta.contractor && onOpenContractorPassport) {
                  onOpenContractorPassport(row.meta.contractor);
                }
              }}
            />
          </div>
        ) : (
        <div className="px-4 py-2.5 bg-[#F8F9FA]/60 dark:bg-slate-950/40 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contractor, PTW, asset…"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-white outline-none focus:border-slate-400"
              />
            </div>

            {activeTab === 'live_gate' && (
              <select
                aria-label="Filter gate status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
              >
                <option value="all">Active &amp; Blocked</option>
                <option value="on_site">On Site Only</option>
                <option value="blocked">Blocked at Gate</option>
                <option value="signed_out">Signed Out Today</option>
              </select>
            )}

            <select
              aria-label="Filter by building"
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportMusterCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
        )}

        {/* TAB 1: LIVE ON-SITE & GATE LOG */}
        {activeTab === 'live_gate' && (
          <div className="overflow-x-auto">
            {filteredVisits.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <UserCheck className="w-8 h-8 text-emerald-600 mx-auto" />
                <div className="text-sm font-bold text-[#111827] dark:text-white">
                  No contractor visits match this filter
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  Launch the Reception QR Kiosk to sign in a visiting contractor or clear filters.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Contractor &amp; Engineer</th>
                    <th className="px-3 py-2.5 font-semibold">Linked Job / Asset</th>
                    <th className="px-3 py-2.5 font-semibold">Compliance Gate Checks</th>
                    <th className="px-3 py-2.5 font-semibold">Active Permit</th>
                    <th className="px-3 py-2.5 font-semibold">Time In &amp; Duration</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredVisits.map((visit) => {
                    const isBlocked = visit.gateStatus === 'blocked';
                    const isSignedOut = visit.gateStatus === 'signed_out';
                    const linkedPermit = visit.permitId ? permitById.get(visit.permitId) : undefined;
                    const fwState = linkedPermit ? computeFireWatchState(linkedPermit, nowTick) : null;
                    const linkedContractor = visit.contractorId
                      ? contractorById.get(visit.contractorId) || null
                      : null;
                    const linkedAsset = visit.assetId ? assetById.get(visit.assetId) : undefined;
                    const durationMins =
                      visit.durationMinutes ??
                      computeVisitDurationMinutes(visit.signedInAt, visit.signedOutAt, nowTick);

                    return (
                      <tr
                        key={visit.id}
                        className={`transition-colors ${
                          isBlocked
                            ? 'bg-rose-50/70 dark:bg-rose-950/30 border-l-4 border-l-rose-600'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-3.5 py-3 max-w-[235px]">
                          <div className="font-bold text-[#111827] dark:text-white truncate">
                            {linkedContractor && onOpenContractorPassport ? (
                              <button
                                type="button"
                                onClick={() => onOpenContractorPassport(linkedContractor)}
                                className="hover:underline text-left cursor-pointer truncate max-w-full block"
                              >
                                {visit.contractorName}
                              </button>
                            ) : (
                              visit.contractorName
                            )}
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            Engineer: <span className="font-medium text-[#111827] dark:text-slate-200">{visit.engineerName}</span> ·{' '}
                            <span className="font-mono">{visit.badgeCode}</span>
                          </div>
                          <div className="mt-1">
                            {isBlocked ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold">
                                <ShieldAlert className="w-3 h-3 shrink-0" />
                                <span>BLOCKED AT GATE: {visit.pliStatusLabel || 'Compliance Fail'}</span>
                              </span>
                            ) : isSignedOut ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                                Signed out {visit.signedOutAt?.slice(11, 16)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                Signed In — {visit.signedInAt.slice(11, 16)}
                                {visit.overrideApprovedBy ? ' (Override)' : ''}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3 max-w-[205px]">
                          <div className="font-semibold text-[#111827] dark:text-white truncate">
                            {visit.reactiveJobRef ? `${visit.reactiveJobRef} — ` : ''}
                            {visit.purpose}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            {visit.assetCode && (
                              <button
                                type="button"
                                disabled={!linkedAsset || !onOpenAssetPassport}
                                onClick={() => linkedAsset && onOpenAssetPassport?.(linkedAsset)}
                                className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 hover:bg-slate-200 cursor-pointer disabled:cursor-default"
                              >
                                {visit.assetCode}
                              </button>
                            )}
                            <span className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                              {visit.building}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[225px]">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
                                visit.pliCheckPassed
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold'
                              }`}
                            >
                              {visit.pliStatusLabel || (visit.pliCheckPassed ? 'PLI Valid' : 'PLI Expired')}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                visit.ramsCheckPassed
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                              }`}
                            >
                              {visit.ramsStatusLabel || (visit.ramsCheckPassed ? 'RAMS Approved' : 'RAMS Missing')}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                visit.asbestosAcknowledged
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {visit.asbestosAcknowledged ? 'Asbestos Ack' : 'Asbestos Pending'}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {isBlocked ? (
                            <span className="inline-flex items-center px-2 py-1 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold">
                              NO PERMIT — ACCESS BLOCKED
                            </span>
                          ) : linkedPermit ? (
                            <button
                              type="button"
                              onClick={() => handleInspectPermit(linkedPermit)}
                              className={`text-left px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                linkedPermit.status === 'fire_watch'
                                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                                  : 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800'
                              }`}
                            >
                              <div className="font-mono font-bold">{linkedPermit.permitNumber}</div>
                              <div className="text-[10px]">
                                {PERMIT_TYPE_META[linkedPermit.permitType].shortLabel}
                                {fwState?.isActive ? ` · Fire Watch ${fwState.remainingFormatted}` : ''}
                              </div>
                            </button>
                          ) : (
                            <span className="inline-flex items-center px-2 py-1 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300 text-[11px] font-medium">
                              Standard Access Only
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#111827] dark:text-white">
                            {isBlocked ? `Blocked ${visit.signedInAt.slice(11, 16)}` : visit.signedInAt.slice(11, 16)}
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            {isBlocked ? '—' : formatDurationHm(durationMins)}
                          </div>
                        </td>

                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isBlocked ? (
                              <>
                                {onSendRenewalLink && (
                                  <button
                                    type="button"
                                    onClick={() => onSendRenewalLink(linkedContractor, visit.contractorName)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 cursor-pointer"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>Send Renewal Link</span>
                                  </button>
                                )}
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOverrideVisit(visit);
                                      setOverrideReason('');
                                    }}
                                    className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[#111827] dark:text-slate-200 cursor-pointer"
                                  >
                                    Override
                                  </button>
                                )}
                              </>
                            ) : !isSignedOut ? (
                              <>
                                {linkedPermit && (
                                  <button
                                    type="button"
                                    onClick={() => handleInspectPermit(linkedPermit)}
                                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
                                  >
                                    Inspect PTW
                                  </button>
                                )}
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onSignOutVisit(visit);
                                      setToastMessage(
                                        `Signed out ${visit.engineerName} (${visit.contractorName}) and logged ${formatDurationHm(durationMins)} on site.`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-950 hover:bg-slate-100 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
                                  >
                                    <LogOut className="w-3 h-3" />
                                    <span>Sign Out</span>
                                  </button>
                                )}
                              </>
                            ) : (
                              <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                                {visit.timeLoggedToJob ? 'Hours logged' : 'Archived'}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 2: ACTIVE PERMITS-TO-WORK */}
        {activeTab === 'active_permits' && (
          <div className="p-4 space-y-3">
            {activePermitsList.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
                <div className="text-sm font-bold text-[#111827] dark:text-white">
                  No active Permits-to-Work right now
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  Click <strong>Issue Permit-to-Work</strong> above to authorise Hot Works, Electrical LOTO, Working at Height, or Confined Space works.
                </p>
              </div>
            ) : (
              activePermitsList.map((permit) => {
                const typeMeta = PERMIT_TYPE_META[permit.permitType];
                const statusMeta = getPermitStatusMeta(permit.status);
                const fw = computeFireWatchState(permit, nowTick);

                return (
                  <div
                    key={permit.id}
                    className={`rounded-xl p-4 border bg-white dark:bg-slate-950/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      permit.status === 'fire_watch'
                        ? 'border-amber-300 dark:border-amber-700'
                        : 'border-[#E5E7EB] dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#111827] dark:text-white">
                          {permit.permitNumber}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${typeMeta.badgeClass}`}>
                          {typeMeta.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                          <span>
                            {fw.isActive ? `Fire-Watch ${fw.remainingFormatted} remaining` : statusMeta.label}
                          </span>
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#111827] dark:text-white">
                        {permit.title}
                      </div>
                      <div className="text-xs text-[#6B7280] dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          <strong>{permit.contractorName}</strong> ({permit.engineerName})
                        </span>
                        <span>
                          {permit.building} · {permit.location}
                        </span>
                        {permit.assetCode && (
                          <span className="font-mono px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 text-[10px]">
                            {permit.assetCode}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Valid until {permit.validUntil.slice(11, 16)}</span>
                        </span>
                      </div>

                      {fw.isActive && (
                        <div className="pt-1 max-w-md space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            <span>60-Minute Hot Works Post-Work Fire-Watch</span>
                            <span className="font-mono">{fw.remainingFormatted} remaining</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-amber-100 dark:bg-amber-950 overflow-hidden">
                            <div
                              className="h-full bg-amber-600 rounded-full transition-all"
                              style={{ width: `${fw.percentElapsed}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => generatePermitToWorkPdf(permit, companyName)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInspectPermit(permit)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white cursor-pointer"
                      >
                        <span>Inspect / Handback</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: PERMIT HISTORY & IMMUTABLE AUDIT */}
        {activeTab === 'history' && (
          <div className="overflow-x-auto">
            {historyPermitsList.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6B7280] dark:text-slate-400">
                Closed and suspended Permits-to-Work will appear here as immutable UK HSE audit records.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Permit &amp; Type</th>
                    <th className="px-3 py-2.5 font-semibold">Contractor &amp; Location</th>
                    <th className="px-3 py-2.5 font-semibold">Status &amp; Handback</th>
                    <th className="px-3 py-2.5 font-semibold">Dual Signatures</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Audit PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {historyPermitsList.map((permit) => {
                    const typeMeta = PERMIT_TYPE_META[permit.permitType];
                    const statusMeta = getPermitStatusMeta(permit.status);
                    return (
                      <tr key={permit.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#111827] dark:text-white">
                              {permit.permitNumber}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${typeMeta.badgeClass}`}>
                              {typeMeta.shortLabel}
                            </span>
                          </div>
                          <div className="text-[11px] font-medium text-[#111827] dark:text-slate-200 mt-0.5">
                            {permit.title}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-[#111827] dark:text-white">
                            {permit.contractorName}
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            {permit.engineerName} · {permit.building}
                          </div>
                        </td>
                        <td className="px-3 py-3 max-w-[240px]">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusMeta.badgeClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                            <span>{statusMeta.label}</span>
                          </span>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                            {permit.handbackNotes || permit.suspendedReason || 'Closed cleanly'}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-[11px] text-[#6B7280] dark:text-slate-400">
                          <div>Issuer: <strong className="text-[#111827] dark:text-slate-200">{permit.issuerName}</strong></div>
                          <div>Acceptor: <strong className="text-[#111827] dark:text-slate-200">{permit.acceptorName}</strong></div>
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onOpenDocumentVault && (
                              <button
                                type="button"
                                onClick={onOpenDocumentVault}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                              >
                                <FileCheck2 className="w-3 h-3" />
                                <span>Vault</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => generatePermitToWorkPdf(permit, companyName)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Admin Gate Override Modal */}
      {overrideVisit && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Gate Override"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  Estates Admin Gate Override
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                  Override gate block for <strong>{overrideVisit.contractorName}</strong> ({overrideVisit.engineerName}). Reason is permanently logged to the UK HSE audit trail.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1">
                Mandatory Risk Justification &amp; Escort Conditions *
              </label>
              <textarea
                rows={3}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Verified renewed PLI broker cover note by email (Policy #UK-88412); Estates Supervisor escorting for emergency make-safe."
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideVisit(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={overrideReason.trim().length < 8}
                onClick={handleConfirmAdminOverride}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 text-white disabled:opacity-40 cursor-pointer"
              >
                Approve Escorted Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Digital Permit-to-Work Drawer */}
      <DigitalPermitDrawer
        isOpen={isPermitDrawerOpen}
        permit={selectedPermit}
        existingPermits={permits}
        orgId={orgId}
        companyName={companyName}
        currentUserName={currentUserName}
        canEdit={canEdit}
        contractors={contractors}
        assets={assets}
        reactiveJobs={reactiveJobs}
        purchaseOrders={purchaseOrders}
        documents={documents}
        onClose={() => setIsPermitDrawerOpen(false)}
        onSavePermit={handleSavePermitWithFeedback}
        onOpenAssetPassport={onOpenAssetPassport}
        onOpenContractorPassport={onOpenContractorPassport}
        onOpenPoModal={onOpenPoModal}
      />

      {/* Zero-Hardware Reception QR Kiosk & Mobile Arrival Gate */}
      <ReceptionQrKioskModal
        isOpen={isKioskOpen}
        orgId={orgId}
        companyName={companyName}
        companyCode={companyCode}
        companyBranding={companyBranding}
        contractors={contractors}
        assets={assets}
        reactiveJobs={reactiveJobs}
        documents={documents}
        visits={visits}
        permits={permits}
        onClose={() => setIsKioskOpen(false)}
        onRecordSiteVisit={onSaveVisit}
        onSignOutVisit={onSignOutVisit}
      />
    </div>
  );
};
