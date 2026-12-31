import React, { Suspense, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  Filter,
  LayoutDashboard,
  ListChecks,
  PhoneCall,
  Plus,
  Presentation,
  Receipt,
  Search,
  ShieldAlert,
  Target,
  Users,
} from 'lucide-react';
import {
  AssetItem,
  AssetPpmRegime,
  BSRIARisk,
  CalloutRecord,
  ComplianceDocument,
  ContractorPortalSubmission,
  ContractorSupplier,
  InventorySkuItem,
  ManagedTeamMember,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
  PurchaseOrderRecord,
  SFG20Tier,
  SummaryStats,
  TenantNotificationRecord,
} from '../../types';
import type { RbacActorContext } from '../../utils/rbac';
import { buildActionInboxSummary } from '../../utils/actionInboxEngine';
import { summarizeDocumentCompliance } from '../../services/documentVaultService';
import { buildRolling12MonthPpmSchedule } from '../../utils/monthlyPpmSchedule';
import { isAssetInactiveForPpm } from '../../utils/ppmCompletion';
import { toNaturalLanguageSystem } from '../../utils/assetSystems';
import { buildAssetLookupIndex, findAssetForCallout } from '../../utils/calloutAssetLink';
import { formatDateUk } from '../ppm/ppmScheduleTypes';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { ComplianceRing } from './ComplianceRing';
import type {
  DistributionSlice,
  MonthlyWorkloadDatum,
  SystemDistributionDatum,
} from './HomeDashboardCharts';
import { BuildingHealthGrid } from './BuildingHealthGrid';
import { DailyWorkHub } from './DailyWorkHub';
import { FirstRunSetupChecklist } from './FirstRunSetupChecklist';
import { VisualHomeOverview } from './VisualHomeOverview';

const TwelveMonthPpmChart = lazyWithRetry(() =>
  import('./HomeDashboardCharts').then((m) => ({ default: m.TwelveMonthPpmChart }))
);
const RiskBreakdownDonut = lazyWithRetry(() =>
  import('./HomeDashboardCharts').then((m) => ({ default: m.RiskBreakdownDonut }))
);
const TopSystemsBarChart = lazyWithRetry(() =>
  import('./HomeDashboardCharts').then((m) => ({ default: m.TopSystemsBarChart }))
);

const ChartSkeleton: React.FC<{ heightClass?: string }> = ({ heightClass = 'h-56' }) => (
  <div
    className={`w-full ${heightClass} rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse flex items-center justify-center text-xs text-slate-400`}
  >
    Loading chart...
  </div>
);
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  JobStatusStepper,
  getCalloutStepperStatus,
  isReactiveJobSlaOverdue,
} from '../shared/JobStatusStepper';
import { recordSessionChange } from '../../data/appChanges';

export type WorkspaceViewId =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'document-vault'
  | 'job-costing'
  | 'my-jobs'
  | 'changelog'
  | 'users'
  | 'companies';

interface HomeOverviewViewProps {
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  personalJobs: PersonalJob[];
  documents?: ComplianceDocument[];
  stats: SummaryStats;
  activeCompanyId?: string;
  activeCompanyName: string;
  userDisplayName: string;
  onNavigateView: (view: WorkspaceViewId) => void;
  onOpenCommandPalette?: () => void;
  onFilterOverdueInRegister: () => void;
  onFilterBuildingInRegister: (building: string) => void;
  onFilterBSRIAInRegister?: (risk: BSRIARisk | '') => void;
  onFilterSFGInRegister?: (tier: SFG20Tier | '') => void;
  onFilterSystemInRegister?: (system: string) => void;
  onOpenNewAsset: () => void;
  onOpenNewCallout: () => void;
  onOpenNewPersonalJob: () => void;
  onQuickCreatePersonalJob?: (jobData: {
    title: string;
    stage: PersonalJobStage;
    priority: PersonalJobPriority;
    dueDate?: string;
    notes?: string;
    linkedBuilding?: string;
  }) => void;
  onMovePersonalJobStage?: (jobId: string, nextStage: PersonalJobStage) => void;
  onOpenEditPersonalJob?: (job: PersonalJob) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenAssetBreakdownAudit?: (
    asset: AssetItem,
    options?: { calloutId?: string | null; reactiveJobId?: string | null }
  ) => void;
  onCompletePpmAsset: (asset: AssetItem, regime?: AssetPpmRegime) => void;
  onOpenCalloutDetail: (callout: CalloutRecord) => void;
  onOpenUpdateCallout?: (callout: CalloutRecord) => void;
  onQuickSaveCallout?: (callout: CalloutRecord) => void;
  onStartReactiveJob?: (job: ReactiveBreakdownJob) => Promise<void> | void;
  onCompleteReactiveJob?: (job: ReactiveBreakdownJob) => Promise<void> | void;
  onOpenEmergencyDirectory: () => void;
  onExportPdf: () => void;
  onOpenBoardPack?: () => void;
  onOpenFrameworkGuide: () => void;
  onOpenUserGuide: () => void;
  onOpenSiteCommercialView?: (building: string) => void;
  // Option 2: Inline Morning Triage Queue data & handlers
  purchaseOrders?: PurchaseOrderRecord[];
  contractorSubmissions?: ContractorPortalSubmission[];
  inventorySkus?: InventorySkuItem[];
  notifications?: TenantNotificationRecord[];
  teamMembers?: ManagedTeamMember[];
  rbacActor?: RbacActorContext;
  canManageJobs?: boolean;
  canApprovePo?: boolean;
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

type AttentionTab = 'overdue' | 'due_month' | 'callouts';
type BreakdownMode = 'bsria' | 'sfg20';
type HomeMode = 'overview' | 'work' | 'insights';

const BSRIA_RANK: Record<BSRIARisk, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const PPM_SLA_TARGET_STORAGE_KEY = 'estates_cafm_ppm_sla_target_pct_v1';
const PPM_SLA_TARGET_PRESETS = [90, 95, 98, 100] as const;

function loadStoredPpmSlaTarget(): number {
  if (typeof window === 'undefined') return 95;
  try {
    const raw = Number(window.localStorage.getItem(PPM_SLA_TARGET_STORAGE_KEY));
    if (PPM_SLA_TARGET_PRESETS.includes(raw as (typeof PPM_SLA_TARGET_PRESETS)[number])) {
      return raw;
    }
  } catch {
    // ignore storage read errors
  }
  return 95;
}

function getDateState(iso?: string): 'overdue' | 'due_soon' | 'on_track' | 'unscheduled' {
  if (!iso || iso === 'Unscheduled') return 'unscheduled';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'unscheduled';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  if (parsed < today) return 'overdue';
  const in30Days = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (parsed <= in30Days) return 'due_soon';
  return 'on_track';
}

function formatPersonalStageLabel(stage: PersonalJob['stage']): string {
  switch (stage) {
    case 'aware':
      return 'Aware';
    case 'started':
      return 'Started';
    case 'ongoing':
      return 'Ongoing';
    case 'completed':
      return 'Completed';
  }
}

export const HomeOverviewView: React.FC<HomeOverviewViewProps> = React.memo(({
  assets,
  ppmRegimes = [],
  contractors,
  callouts,
  reactiveJobs = [],
  personalJobs,
  documents = [],
  stats,
  activeCompanyId = 'goodenough',
  activeCompanyName,
  userDisplayName,
  onNavigateView,
  onOpenCommandPalette,
  onFilterOverdueInRegister,
  onFilterBuildingInRegister,
  onFilterBSRIAInRegister,
  onFilterSFGInRegister,
  onFilterSystemInRegister,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenNewPersonalJob,
  onQuickCreatePersonalJob,
  onMovePersonalJobStage,
  onOpenEditPersonalJob,
  onOpenAssetPassport,
  onOpenAssetBreakdownAudit,
  onCompletePpmAsset,
  onOpenCalloutDetail,
  onOpenUpdateCallout,
  onQuickSaveCallout,
  onStartReactiveJob,
  onCompleteReactiveJob,
  onOpenEmergencyDirectory,
  onExportPdf,
  onOpenBoardPack,
  onOpenFrameworkGuide,
  onOpenUserGuide,
  onOpenSiteCommercialView,
  purchaseOrders = [],
  contractorSubmissions = [],
  inventorySkus = [],
  notifications = [],
  teamMembers = [],
  rbacActor,
  canManageJobs = false,
  canApprovePo = false,
  onAssignReactiveJob,
  onOpenReactiveJob,
  onApprovePo,
  onInspectPo,
  onOpenContractorReviewQueue,
  onSendRenewalLink,
  onOpenDocumentVault,
}) => {
  const [homeMode, setHomeMode] = useState<HomeMode>('overview');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('ALL');

  const morningTriageSummary = useMemo(
    () =>
      buildActionInboxSummary({
        assets,
        ppmRegimes,
        reactiveJobs,
        purchaseOrders,
        contractorSubmissions,
        contractors,
        documents,
        inventorySkus,
        notifications,
        selectedBuilding,
        rbacActor,
      }),
    [
      assets,
      ppmRegimes,
      reactiveJobs,
      purchaseOrders,
      contractorSubmissions,
      contractors,
      documents,
      inventorySkus,
      notifications,
      selectedBuilding,
      rbacActor,
    ]
  );
  const [breakdownMode, setBreakdownMode] = useState<BreakdownMode>('bsria');
  const [attentionTab, setAttentionTab] = useState<AttentionTab>('overdue');
  const [slaTargetPct, setSlaTargetPct] = useState<number>(() => loadStoredPpmSlaTarget());

  const handleSlaTargetChange = (nextTarget: number) => {
    const previousTarget = slaTargetPct;
    setSlaTargetPct(nextTarget);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(PPM_SLA_TARGET_STORAGE_KEY, String(nextTarget));
      } catch {
        // ignore storage write errors
      }
    }
    if (nextTarget !== previousTarget) {
      recordSessionChange(
        'update',
        `PPM SLA Target Updated to ${nextTarget}%`,
        `Changed company PPM on-time SLA target from ${previousTarget}% to ${nextTarget}%.`,
        {
          userName: userDisplayName || undefined,
          companyId: activeCompanyId,
        }
      );
    }
  };

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const shortTodayFormatted = useMemo(() => {
    return `Today, ${new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    })}`;
  }, []);

  const allPhysicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent),
    [assets]
  );

  // Available buildings for interactive dashboard scope filter
  const availableBuildings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of allPhysicalAssets) {
      const b = a.building?.trim() || 'General Campus';
      counts.set(b, (counts.get(b) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [allPhysicalAssets]);

  // Scoped assets for live dashboard charts & metrics
  const scopedAssets = useMemo(() => {
    if (selectedBuilding === 'ALL') return assets;
    return assets.filter((a) => (a.building?.trim() || 'General Campus') === selectedBuilding);
  }, [assets, selectedBuilding]);

  const physicalAssets = useMemo(
    () => scopedAssets.filter((a) => !a.isVirtualParent),
    [scopedAssets]
  );

  // Schedule health counts (On Track / Due Soon / Overdue / Unscheduled)
  const scheduleHealth = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    let onTrack = 0;
    let unscheduled = 0;
    for (const asset of physicalAssets) {
      const state = getDateState(asset.nextDueDate);
      if (state === 'overdue') overdue += 1;
      else if (state === 'due_soon') dueSoon += 1;
      else if (state === 'on_track') onTrack += 1;
      else unscheduled += 1;
    }
    const scheduledTotal = overdue + dueSoon + onTrack;
    const onTrackPct = scheduledTotal > 0 ? Math.round((onTrack / scheduledTotal) * 100) : 100;
    const dueSoonPct = scheduledTotal > 0 ? Math.round((dueSoon / scheduledTotal) * 100) : 0;
    const overduePct = scheduledTotal > 0 ? Math.max(0, 100 - onTrackPct - dueSoonPct) : 0;
    return {
      overdue,
      dueSoon,
      onTrack,
      unscheduled,
      scheduledTotal,
      onTrackPct,
      dueSoonPct,
      overduePct,
    };
  }, [physicalAssets]);

  // On-time PPM completion SLA metrics (scoped to active scheduled physical assets)
  const ppmSlaMetrics = useMemo(() => {
    let scheduledCount = 0;
    let onTimeCount = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;

    for (const asset of physicalAssets) {
      if (isAssetInactiveForPpm(asset) || asset.ppmFrequency === 'None') continue;
      const state = getDateState(asset.nextDueDate);
      if (state === 'unscheduled') continue;
      scheduledCount += 1;
      if (state === 'overdue') {
        overdueCount += 1;
      } else {
        onTimeCount += 1;
        if (state === 'due_soon') dueSoonCount += 1;
      }
    }

    const onTimePct =
      scheduledCount > 0 ? Math.round((onTimeCount / scheduledCount) * 1000) / 10 : 100;
    const deltaPct = Math.round((onTimePct - slaTargetPct) * 10) / 10;
    const requiredOnTimeForTarget = Math.ceil((slaTargetPct / 100) * scheduledCount);
    const neededToMeetTarget = Math.max(0, requiredOnTimeForTarget - onTimeCount);
    const status: 'met' | 'near' | 'below' =
      onTimePct >= slaTargetPct ? 'met' : onTimePct >= slaTargetPct - 5 ? 'near' : 'below';

    return {
      scheduledCount,
      onTimeCount,
      overdueCount,
      dueSoonCount,
      onTimePct,
      deltaPct,
      neededToMeetTarget,
      status,
    };
  }, [physicalAssets, slaTargetPct]);

  // Overdue items prioritized by Statutory first, then BSRIA Risk Critical -> Low, then oldest due date
  const overdueItems = useMemo(() => {
    return physicalAssets
      .filter((a) => getDateState(a.nextDueDate) === 'overdue')
      .sort((a, b) => {
        const aStat = a.sfg20Tier === 'Statutory' ? 0 : a.sfg20Tier === 'Mandatory' ? 1 : 2;
        const bStat = b.sfg20Tier === 'Statutory' ? 0 : b.sfg20Tier === 'Mandatory' ? 1 : 2;
        if (aStat !== bStat) return aStat - bStat;
        const diffRisk = (BSRIA_RANK[b.bsriaRisk] || 0) - (BSRIA_RANK[a.bsriaRisk] || 0);
        if (diffRisk !== 0) return diffRisk;
        return (a.nextDueDate || '').localeCompare(b.nextDueDate || '');
      });
  }, [physicalAssets]);

  const dueSoonItems = useMemo(() => {
    return physicalAssets
      .filter((a) => getDateState(a.nextDueDate) === 'due_soon')
      .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));
  }, [physicalAssets]);

  // Statutory compliance metrics
  const statutoryStats = useMemo(() => {
    const statutory = physicalAssets.filter((a) => a.sfg20Tier === 'Statutory');
    const overdueStatutory = statutory.filter((a) => getDateState(a.nextDueDate) === 'overdue').length;
    const compliant = Math.max(0, statutory.length - overdueStatutory);
    const rate = statutory.length > 0 ? Math.round((compliant / statutory.length) * 1000) / 10 : 100;
    return {
      total: statutory.length,
      compliant,
      overdue: overdueStatutory,
      rate,
    };
  }, [physicalAssets]);

  // Rolling 12-month PPM schedule for chart & current month panel
  const rollingSchedule = useMemo(
    () => buildRolling12MonthPpmSchedule(scopedAssets, contractors),
    [scopedAssets, contractors]
  );

  const currentMonthBucket = rollingSchedule[0] || null;

  const monthlyWorkloadData: MonthlyWorkloadDatum[] = useMemo(() => {
    return rollingSchedule.map((bucket) => {
      const discretionary = Math.max(
        0,
        bucket.totalTasks - bucket.statutoryCount - bucket.mandatoryCount
      );
      return {
        id: bucket.id,
        month: bucket.shortLabel,
        fullLabel: bucket.fullLabel,
        overdue: bucket.overdueCount,
        statutory: Math.max(0, bucket.statutoryCount - bucket.overdueCount),
        mandatory: bucket.mandatoryCount,
        discretionary,
        totalTasks: bucket.totalTasks,
        hours: bucket.totalEstimatedHours,
      };
    });
  }, [rollingSchedule]);

  const annualTotals = useMemo(() => {
    let tasks = 0;
    let hours = 0;
    for (const m of monthlyWorkloadData) {
      tasks += m.totalTasks;
      hours += m.hours;
    }
    return { tasks, hours };
  }, [monthlyWorkloadData]);

  // Donut Chart Slices: BSRIA Risk or SFG20 Tier
  const distributionSlices: DistributionSlice[] = useMemo(() => {
    const total = physicalAssets.length || 1;
    if (breakdownMode === 'bsria') {
      const counts: Record<BSRIARisk, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
      for (const a of physicalAssets) {
        if (a.bsriaRisk in counts) counts[a.bsriaRisk] += 1;
      }
      return [
        {
          key: 'Critical',
          label: 'Critical Risk',
          count: counts.Critical,
          percent: Math.round((counts.Critical / total) * 100),
          color: '#DC2626',
        },
        {
          key: 'High',
          label: 'High Risk',
          count: counts.High,
          percent: Math.round((counts.High / total) * 100),
          color: '#EA580C',
        },
        {
          key: 'Medium',
          label: 'Medium Risk',
          count: counts.Medium,
          percent: Math.round((counts.Medium / total) * 100),
          color: '#D97706',
        },
        {
          key: 'Low',
          label: 'Low Risk',
          count: counts.Low,
          percent: Math.round((counts.Low / total) * 100),
          color: '#16A34A',
        },
      ];
    }

    const sfgCounts: Record<SFG20Tier, number> = {
      Statutory: 0,
      Mandatory: 0,
      Discretionary: 0,
    };
    for (const a of physicalAssets) {
      if (a.sfg20Tier in sfgCounts) sfgCounts[a.sfg20Tier] += 1;
    }
    return [
      {
        key: 'Statutory',
        label: 'Statutory (Legal)',
        count: sfgCounts.Statutory,
        percent: Math.round((sfgCounts.Statutory / total) * 100),
        color: '#DC2626',
      },
      {
        key: 'Mandatory',
        label: 'Mandatory (Core)',
        count: sfgCounts.Mandatory,
        percent: Math.round((sfgCounts.Mandatory / total) * 100),
        color: '#D97706',
      },
      {
        key: 'Discretionary',
        label: 'Discretionary',
        count: sfgCounts.Discretionary,
        percent: Math.round((sfgCounts.Discretionary / total) * 100),
        color: '#0284C7',
      },
    ];
  }, [physicalAssets, breakdownMode]);

  // Top 6 Building Systems distribution
  const topSystemsData: SystemDistributionDatum[] = useMemo(() => {
    const map = new Map<string, { raw: string; total: number; overdue: number }>();
    for (const asset of physicalAssets) {
      const label = toNaturalLanguageSystem(asset.assetSystem || 'General Plant');
      const existing = map.get(label) || {
        raw: asset.assetSystem || label,
        total: 0,
        overdue: 0,
      };
      existing.total += 1;
      if (getDateState(asset.nextDueDate) === 'overdue') existing.overdue += 1;
      map.set(label, existing);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 6)
      .map(([label, meta]) => ({
        system: meta.raw,
        shortLabel: label.length > 19 ? `${label.slice(0, 18)}…` : label,
        total: meta.total,
        overdue: meta.overdue,
      }));
  }, [physicalAssets]);

  // Active reactive callouts (scoped by building if selected)
  const openCallouts = useMemo(() => {
    const priorityRank: Record<string, number> = {
      Emergency: 0,
      Urgent: 1,
      Routine: 2,
    };
    return callouts
      .filter((c) => {
        if (c.status === 'closed') return false;
        if (selectedBuilding !== 'ALL' && (c.building?.trim() || 'General Campus') !== selectedBuilding) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = priorityRank[a.priority] ?? 9;
        const pb = priorityRank[b.priority] ?? 9;
        if (pa !== pb) return pa - pb;
        return (b.calloutDateTime || '').localeCompare(a.calloutDateTime || '');
      });
  }, [callouts, selectedBuilding]);

  const homeAssetIndex = useMemo(() => buildAssetLookupIndex(assets), [assets]);

  const calloutSeverity = useMemo(() => {
    let emergency = 0;
    let urgent = 0;
    let routine = 0;
    for (const c of openCallouts) {
      if (c.priority === 'Emergency') emergency += 1;
      else if (c.priority === 'Urgent') urgent += 1;
      else routine += 1;
    }
    return { emergency, urgent, routine };
  }, [openCallouts]);

  // Active private personal jobs (using real lowercase stages)
  const activePersonalJobs = useMemo(() => {
    const stageRank: Record<PersonalJob['stage'], number> = {
      ongoing: 0,
      started: 1,
      aware: 2,
      completed: 3,
    };
    return personalJobs
      .filter((j) => j.stage !== 'completed')
      .sort((a, b) => (stageRank[a.stage] ?? 9) - (stageRank[b.stage] ?? 9));
  }, [personalJobs]);

  const personalJobStages = useMemo(() => {
    let aware = 0;
    let started = 0;
    let ongoing = 0;
    let completed = 0;
    for (const j of personalJobs) {
      if (j.stage === 'aware') aware += 1;
      else if (j.stage === 'started') started += 1;
      else if (j.stage === 'ongoing') ongoing += 1;
      else if (j.stage === 'completed') completed += 1;
    }
    return { aware, started, ongoing, completed };
  }, [personalJobs]);

  // Campus Building Health (always shows campus-wide comparison so users can click any building)
  const buildingHealth = useMemo(() => {
    const map = new Map<
      string,
      { building: string; total: number; overdue: number; dueSoon: number; critical: number }
    >();
    for (const asset of allPhysicalAssets) {
      const b = asset.building?.trim() || 'General Campus';
      const entry = map.get(b) || { building: b, total: 0, overdue: 0, dueSoon: 0, critical: 0 };
      entry.total += 1;
      const dState = getDateState(asset.nextDueDate);
      if (dState === 'overdue') entry.overdue += 1;
      else if (dState === 'due_soon') entry.dueSoon += 1;
      if (asset.bsriaRisk === 'Critical' || asset.bsriaRisk === 'High') entry.critical += 1;
      map.set(b, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => {
        if (b.overdue !== a.overdue) return b.overdue - a.overdue;
        return b.total - a.total;
      })
      .slice(0, 6);
  }, [allPhysicalAssets]);

  // Active 24/7 emergency contractors
  const emergencyContractors = useMemo(() => {
    return contractors
      .filter((c) => c.status === 'Active' && (c.emergencyPhone || c.officePhone))
      .slice(0, 4);
  }, [contractors]);

  const firstName = useMemo(() => {
    const trimmed = (userDisplayName || '').trim();
    if (!trimmed) return 'Estates Team';
    return trimmed.split(/\s+/)[0];
  }, [userDisplayName]);

  const handleDonutDrilldown = (key: string) => {
    if (breakdownMode === 'bsria' && onFilterBSRIAInRegister) {
      onFilterBSRIAInRegister(key as BSRIARisk);
    } else if (breakdownMode === 'sfg20' && onFilterSFGInRegister) {
      onFilterSFGInRegister(key as SFG20Tier);
    } else {
      onNavigateView('table');
    }
  };

  const totalOpenWorkCount =
    openCallouts.length + activePersonalJobs.length + scheduleHealth.overdue + scheduleHealth.dueSoon;

  return (
    <div id="home-overview-view" className="space-y-6 animate-fadeIn">
      {/* First-Run 5-Minute Setup Checklist for newly created company workspaces */}
      <FirstRunSetupChecklist
        companyId={activeCompanyId}
        companyName={activeCompanyName}
        assetsCount={physicalAssets.length}
        contractorsCount={contractors.length}
        documentsCount={documents.length}
        onNavigateView={onNavigateView}
        onOpenNewAsset={onOpenNewAsset}
      />

      {/* Clean, Airy Page Header (Matches Simplified Visual Overview Aesthetic) */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-1">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Welcome back, {firstName}</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {activeCompanyName}
            </span>
            {homeMode !== 'overview' && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span>{todayFormatted}</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {homeMode === 'work'
                    ? `${totalOpenWorkCount} active work item${totalOpenWorkCount === 1 ? '' : 's'}`
                    : `${physicalAssets.length} active plant assets`}
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
            {homeMode === 'overview'
              ? 'Estates Overview'
              : homeMode === 'work'
              ? `Today's Work Queue`
              : 'Estates Charts & Insights'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Live Building Scope Switcher */}
          {availableBuildings.length > 1 && (
            <div className="inline-flex h-9 items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 text-xs shadow-2xs">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <label htmlFor="home-building-scope" className="sr-only">
                Filter workspace by building
              </label>
              <select
                id="home-building-scope"
                value={selectedBuilding}
                onChange={(e) => setSelectedBuilding(e.target.value)}
                className="bg-transparent text-slate-800 dark:text-slate-100 font-semibold leading-none focus:outline-none cursor-pointer pr-1 max-w-[165px]"
              >
                <option value="ALL" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                  All Buildings
                </option>
                {availableBuildings.map((b) => (
                  <option key={b} value={b} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Clean 3-Mode Switcher: Overview (Visual Default) | Work Queue | Insights */}
          <div
            role="tablist"
            aria-label="Home workspace mode"
            className="inline-flex h-9 items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700"
          >
            <button
              id="home-mode-overview-btn"
              type="button"
              role="tab"
              aria-selected={homeMode === 'overview'}
              onClick={() => setHomeMode('overview')}
              className={`inline-flex h-7 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold leading-none transition-all cursor-pointer whitespace-nowrap ${
                homeMode === 'overview'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>Overview</span>
            </button>
            <button
              id="home-mode-work-btn"
              type="button"
              role="tab"
              aria-selected={homeMode === 'work'}
              onClick={() => setHomeMode('work')}
              className={`inline-flex h-7 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold leading-none transition-all cursor-pointer whitespace-nowrap ${
                homeMode === 'work'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5 shrink-0" />
              <span>Work Queue</span>
            </button>
            <button
              id="home-mode-insights-btn"
              type="button"
              role="tab"
              aria-selected={homeMode === 'insights'}
              onClick={() => setHomeMode('insights')}
              className={`inline-flex h-7 items-center gap-1.5 px-3 rounded-lg text-xs font-semibold leading-none transition-all cursor-pointer whitespace-nowrap ${
                homeMode === 'insights'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Insights</span>
            </button>
          </div>

          {onOpenBoardPack && (
            <button
              id="home-header-board-pack-btn"
              type="button"
              onClick={onOpenBoardPack}
              className="inline-flex h-9 items-center gap-1.5 px-3 rounded-xl text-xs font-semibold leading-none text-white bg-slate-900 hover:bg-slate-800 dark:bg-orange-600 dark:hover:bg-orange-500 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              title="Create or present Monthly Governor / Board Compliance Pack (Admins)"
            >
              <Presentation className="w-3.5 h-3.5 text-orange-400 dark:text-white shrink-0" />
              <span>Board Pack</span>
            </button>
          )}

          {onOpenCommandPalette && (
            <button
              id="home-quick-jump-btn"
              type="button"
              onClick={onOpenCommandPalette}
              className="hidden sm:inline-flex h-9 items-center gap-2 px-3 rounded-xl text-xs font-medium leading-none text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              title="Instant jump to any asset, PPM regime, certificate, or contractor (Cmd/Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <kbd className="cafm-kbd text-slate-500 dark:text-slate-300 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800">⌘K</kbd>
            </button>
          )}

          {/* Calm Today Date Pill */}
          <div className="hidden md:inline-flex h-9 items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-2xs whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{shortTodayFormatted}</span>
          </div>
        </div>
      </header>

      {homeMode === 'overview' ? (
        <VisualHomeOverview
          assets={assets}
          ppmRegimes={ppmRegimes}
          callouts={callouts}
          reactiveJobs={reactiveJobs}
          documents={documents}
          selectedBuilding={selectedBuilding}
          onSelectBuilding={setSelectedBuilding}
          ppmSlaMetrics={ppmSlaMetrics}
          slaTargetPct={slaTargetPct}
          overdueItems={overdueItems}
          dueSoonItems={dueSoonItems}
          openCallouts={openCallouts}
          onNavigateView={onNavigateView}
          onSwitchToWorkQueue={() => setHomeMode('work')}
          onSwitchToInsights={() => setHomeMode('insights')}
          onFilterOverdueInRegister={onFilterOverdueInRegister}
          onFilterBuildingInRegister={onFilterBuildingInRegister}
          onOpenAssetPassport={onOpenAssetPassport}
          onCompletePpmAsset={onCompletePpmAsset}
          onOpenCalloutDetail={onOpenCalloutDetail}
          onOpenNewAsset={onOpenNewAsset}
          onOpenNewCallout={onOpenNewCallout}
          onOpenEmergencyDirectory={onOpenEmergencyDirectory}
          onExportPdf={onExportPdf}
          onOpenBoardPack={onOpenBoardPack}
          onOpenUserGuide={onOpenUserGuide}
          onOpenSiteCommercialView={onOpenSiteCommercialView}
          teamMembers={teamMembers}
          morningTriageSummary={morningTriageSummary}
          canManageJobs={canManageJobs}
          canApprovePo={canApprovePo}
          onAssignReactiveJob={onAssignReactiveJob}
          onOpenReactiveJob={onOpenReactiveJob}
          onApprovePo={onApprovePo}
          onInspectPo={onInspectPo}
          onOpenContractorReviewQueue={onOpenContractorReviewQueue}
          onSendRenewalLink={onSendRenewalLink}
          onOpenDocumentVault={onOpenDocumentVault}
        />
      ) : homeMode === 'work' ? (
        <>
          <BuildingHealthGrid
            assets={assets}
            callouts={callouts}
            reactiveJobs={reactiveJobs}
            documents={documents}
            ppmRegimes={ppmRegimes}
            selectedBuilding={selectedBuilding}
            onSelectBuilding={setSelectedBuilding}
            onOpenSiteCommercialView={onOpenSiteCommercialView}
          />

          <DailyWorkHub
            assets={assets}
            contractors={contractors}
            callouts={callouts}
            reactiveJobs={reactiveJobs}
            personalJobs={personalJobs}
            selectedBuilding={selectedBuilding}
            onOpenNewAsset={onOpenNewAsset}
            onOpenNewCallout={onOpenNewCallout}
            onOpenNewPersonalJob={onOpenNewPersonalJob}
            onQuickCreatePersonalJob={onQuickCreatePersonalJob}
            onMovePersonalJobStage={onMovePersonalJobStage}
            onOpenEditPersonalJob={onOpenEditPersonalJob}
            onCompletePpmAsset={onCompletePpmAsset}
            onOpenAssetPassport={onOpenAssetPassport}
            onOpenAssetBreakdownAudit={onOpenAssetBreakdownAudit}
            onOpenCalloutDetail={onOpenCalloutDetail}
            onOpenUpdateCallout={onOpenUpdateCallout}
            onQuickSaveCallout={onQuickSaveCallout}
            onStartReactiveJob={onStartReactiveJob}
            onCompleteReactiveJob={onCompleteReactiveJob}
            currentUserDisplayName={userDisplayName}
            onNavigateView={onNavigateView}
          />
        </>
      ) : (
        <>
          {/* Interactive Visual Building Health Cards */}
          <BuildingHealthGrid
            assets={assets}
            callouts={callouts}
            reactiveJobs={reactiveJobs}
            documents={documents}
            ppmRegimes={ppmRegimes}
            selectedBuilding={selectedBuilding}
            onSelectBuilding={setSelectedBuilding}
            onOpenSiteCommercialView={onOpenSiteCommercialView}
          />

          {/* Expiring / Expired Statutory Certificates Banner */}
          {(() => {
            const docStats = summarizeDocumentCompliance(documents);
            if (docStats.expiredCount === 0 && docStats.expiring30Count === 0) return null;
            return (
              <section
                id="home-certificate-expiry-alert"
                className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  docStats.expiredCount > 0
                    ? 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/80'
                    : 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/80'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <FileCheck2
                    className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
                      docStats.expiredCount > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                  <div className="text-xs text-slate-800 dark:text-slate-100">
                    <span className="font-bold">Certificate Vault Attention:</span>{' '}
                    {docStats.expiredCount > 0 && (
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        {docStats.expiredCount} expired{' '}
                        {docStats.expiredCount === 1 ? 'certificate' : 'certificates'}
                      </span>
                    )}
                    {docStats.expiredCount > 0 && docStats.expiring30Count > 0 && ' · '}
                    {docStats.expiring30Count > 0 && (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {docStats.expiring30Count} expiring within 30 days
                      </span>
                    )}{' '}
                    across {docStats.total} stored compliance documents.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView('document-vault')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <span>Review in Vault</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </section>
            );
          })()}

          {/* Visual PPM On-Time Completion SLA Target Progress Bar */}
          <section
            id="home-ppm-sla-bar"
            aria-label="PPM on-time completion SLA target progress"
            className="cafm-surface-card rounded-xl px-5 py-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    ppmSlaMetrics.status === 'met'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                      : ppmSlaMetrics.status === 'near'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                  }`}
                >
                  <Target className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                      PPM On-Time Completion SLA
                    </h2>
                    {selectedBuilding !== 'ALL' && (
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        · {selectedBuilding}
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        ppmSlaMetrics.status === 'met'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ppmSlaMetrics.status === 'near'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      ·{' '}
                      {ppmSlaMetrics.status === 'met'
                        ? 'On Target'
                        : ppmSlaMetrics.status === 'near'
                        ? 'Near SLA Threshold'
                        : 'Below SLA Target'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    {ppmSlaMetrics.onTimeCount} / {ppmSlaMetrics.scheduledCount} scheduled PPMs on time
                    {ppmSlaMetrics.overdueCount > 0 ? ` · ${ppmSlaMetrics.overdueCount} overdue` : ' · 0 overdue'}
                    {statutoryStats.total > 0
                      ? ` · Statutory ${statutoryStats.rate.toFixed(1)}% (${statutoryStats.compliant}/${statutoryStats.total})`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 sm:gap-4 shrink-0">
                <div className="flex items-baseline gap-2 font-mono tabular-nums">
                  <span
                    id="home-ppm-sla-actual-pct"
                    className={`text-2xl font-bold leading-none ${
                      ppmSlaMetrics.status === 'met'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : ppmSlaMetrics.status === 'near'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {ppmSlaMetrics.onTimePct.toFixed(1)}%
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / {slaTargetPct}% target
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs">
                  <label
                    htmlFor="home-ppm-sla-target-select"
                    className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap"
                  >
                    SLA Target:
                  </label>
                  <select
                    id="home-ppm-sla-target-select"
                    value={slaTargetPct}
                    onChange={(e) => handleSlaTargetChange(Number(e.target.value))}
                    className="h-7 px-2 text-xs font-semibold font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    {PPM_SLA_TARGET_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}%
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  id="home-ppm-sla-action-btn"
                  type="button"
                  onClick={
                    ppmSlaMetrics.overdueCount > 0
                      ? onFilterOverdueInRegister
                      : () => onNavigateView('ppm-schedule')
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {ppmSlaMetrics.overdueCount > 0
                      ? `Review ${ppmSlaMetrics.overdueCount} Overdue`
                      : 'Open PPM Schedule'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Visual Progress Track with Target Threshold Marker */}
            <div className="mt-4 pt-3.5 relative">
              <div
                className="absolute top-0 -translate-x-1/2 text-[10px] font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap select-none"
                style={{ left: `${Math.min(96, Math.max(4, slaTargetPct))}%` }}
              >
                SLA {slaTargetPct}%
              </div>

              <div
                role="progressbar"
                aria-label="On-time PPM completion percentage against SLA target"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(ppmSlaMetrics.onTimePct)}
                aria-valuetext={`${ppmSlaMetrics.onTimePct.toFixed(1)}% on-time PPM completion against ${slaTargetPct}% SLA target`}
                className="relative h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible"
              >
                <div className="h-full w-full rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      ppmSlaMetrics.status === 'met'
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : ppmSlaMetrics.status === 'near'
                        ? 'bg-amber-500 dark:bg-amber-400'
                        : 'bg-rose-600 dark:bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, ppmSlaMetrics.onTimePct))}%` }}
                  />
                </div>

                {/* Target Threshold Indicator Line */}
                <div
                  aria-hidden="true"
                  className="absolute -top-1 -bottom-1 w-0.5 bg-slate-900 dark:bg-white rounded-full shadow-2xs pointer-events-none"
                  style={{ left: `${slaTargetPct}%` }}
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
                <div className="font-sans text-xs">
                  {ppmSlaMetrics.scheduledCount === 0 ? (
                    <span>No scheduled PPM assets in current scope</span>
                  ) : ppmSlaMetrics.status === 'met' ? (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {ppmSlaMetrics.deltaPct > 0
                        ? `+${ppmSlaMetrics.deltaPct.toFixed(1)}% above ${slaTargetPct}% SLA target`
                        : `Meeting ${slaTargetPct}% SLA target`}
                    </span>
                  ) : (
                    <span
                      className={`font-semibold ${
                        ppmSlaMetrics.status === 'near'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {Math.abs(ppmSlaMetrics.deltaPct).toFixed(1)}% below target · Complete{' '}
                      {ppmSlaMetrics.neededToMeetTarget} overdue PPM
                      {ppmSlaMetrics.neededToMeetTarget === 1 ? '' : 's'} to reach {slaTargetPct}%
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Row 1: 4 Visual KPI Cards with Gauges & Segmented Status Bars */}
          <section aria-label="Key visual estate metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Statutory Compliance Gauge */}
        <button
          type="button"
          onClick={() => onNavigateView('risk-intelligence')}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex items-center justify-between gap-4"
        >
          <div className="min-w-0 space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Statutory Compliance
            </div>
            <div
              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums leading-none ${
                statutoryStats.rate >= 95
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : statutoryStats.rate >= 85
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {statutoryStats.rate.toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {statutoryStats.compliant} / {statutoryStats.total} legal assets on time
            </div>
            <div className="pt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors">
              <span>Risk Matrix</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>

          <ComplianceRing percent={statutoryStats.rate} size={68} strokeWidth={6} />
        </button>

        {/* KPI 2: PPM Schedule Health Bar */}
        <button
          type="button"
          onClick={onFilterOverdueInRegister}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                PPM Schedule Health
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums leading-none ${
                    scheduleHealth.overdue > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {scheduleHealth.overdue}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  overdue · {scheduleHealth.dueSoon} due ≤30d
                </span>
              </div>
            </div>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                scheduleHealth.overdue > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              <div
                className="h-full bg-emerald-600 dark:bg-emerald-500"
                style={{ width: `${scheduleHealth.onTrackPct}%` }}
                title={`On track: ${scheduleHealth.onTrack}`}
              />
              <div
                className="h-full bg-amber-500"
                style={{ width: `${scheduleHealth.dueSoonPct}%` }}
                title={`Due within 30 days: ${scheduleHealth.dueSoon}`}
              />
              <div
                className="h-full bg-rose-600"
                style={{ width: `${scheduleHealth.overduePct}%` }}
                title={`Overdue: ${scheduleHealth.overdue}`}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>{scheduleHealth.onTrack} on track</span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-slate-700 dark:text-slate-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400">
                Inspect <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </button>

        {/* KPI 3: Reactive & Callouts Severity */}
        <button
          type="button"
          onClick={() => onNavigateView('reactive')}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Active Reactive &amp; Callouts
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums leading-none text-slate-900 dark:text-white">
                  {openCallouts.length}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  open logs
                </span>
              </div>
            </div>
            <PhoneCall
              className={`w-4 h-4 shrink-0 ${
                calloutSeverity.emergency > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : openCallouts.length > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-400'
              }`}
            />
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-rose-100 dark:bg-rose-950 overflow-hidden">
                  <div
                    className="h-full bg-rose-600"
                    style={{
                      width: `${openCallouts.length > 0 ? Math.round((calloutSeverity.emergency / openCallouts.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="text-rose-700 dark:text-rose-400 font-semibold">
                  {calloutSeverity.emergency} Emrg
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-amber-100 dark:bg-amber-950 overflow-hidden">
                  <div
                    className="h-full bg-amber-500"
                    style={{
                      width: `${openCallouts.length > 0 ? Math.round((calloutSeverity.urgent / openCallouts.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  {calloutSeverity.urgent} Urg
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-slate-500"
                    style={{
                      width: `${openCallouts.length > 0 ? Math.round((calloutSeverity.routine / openCallouts.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="text-slate-600 dark:text-slate-400">
                  {calloutSeverity.routine} Rout
                </span>
              </div>
            </div>
          </div>
        </button>

        {/* KPI 4: Personal Board Pipeline */}
        <button
          type="button"
          onClick={() => onNavigateView('my-jobs')}
          className="group text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                My Open Jobs
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums leading-none text-slate-900 dark:text-white">
                  {activePersonalJobs.length}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  active · {personalJobStages.completed} done
                </span>
              </div>
            </div>
            <ClipboardList className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {activePersonalJobs.length > 0 && (
                <>
                  <div
                    className="h-full bg-[#EA580C]"
                    style={{
                      width: `${Math.round((personalJobStages.ongoing / activePersonalJobs.length) * 100)}%`,
                    }}
                    title={`Ongoing: ${personalJobStages.ongoing}`}
                  />
                  <div
                    className="h-full bg-sky-600"
                    style={{
                      width: `${Math.round((personalJobStages.started / activePersonalJobs.length) * 100)}%`,
                    }}
                    title={`Started: ${personalJobStages.started}`}
                  />
                  <div
                    className="h-full bg-slate-400"
                    style={{
                      width: `${Math.round((personalJobStages.aware / activePersonalJobs.length) * 100)}%`,
                    }}
                    title={`Aware: ${personalJobStages.aware}`}
                  />
                </>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>
                {personalJobStages.ongoing} ongoing · {personalJobStages.started + personalJobStages.aware} queued
              </span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-slate-700 dark:text-slate-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400">
                Board <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Row 2: Visual Analytics Row (12-Month Stacked PPM Chart + Risk/SFG20 Interactive Donut) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left (8 cols): 12-Month Rolling PPM Compliance Workload Chart */}
        <section className="xl:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                12-Month Rolling PPM Workload Forecast
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                  {annualTotals.tasks}
                </span>{' '}
                scheduled visits across the next 12 months
                {annualTotals.hours > 0 ? (
                  <>
                    {' · '}
                    <span className="font-mono tabular-nums">
                      {Math.round(annualTotals.hours)} est. hours
                    </span>
                  </>
                ) : null}
                . Click any bar to manage visits.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                Overdue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#EA580C]" />
                Statutory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-600" />
                Mandatory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
                Discretionary
              </span>
            </div>
          </div>

          <Suspense fallback={<ChartSkeleton heightClass="h-60" />}>
            <TwelveMonthPpmChart
              data={monthlyWorkloadData}
              onSelectMonth={() => onNavigateView('ppm-schedule')}
            />
          </Suspense>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Current month ({currentMonthBucket?.fullLabel || 'This Month'}):{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                {currentMonthBucket?.totalTasks || 0} visits across {currentMonthBucket?.servicingCompaniesCount || 0} servicing groups
              </span>
            </span>
            <button
              type="button"
              onClick={() => onNavigateView('ppm-schedule')}
              className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
            >
              <span>Open 12-Month Schedule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Right (4 cols): Asset Risk & SFG20 Visual Donut Breakdown */}
        <section className="xl:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Asset Risk Profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any tier to filter register
              </p>
            </div>

            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBreakdownMode('bsria')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  breakdownMode === 'bsria'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                BSRIA
              </button>
              <button
                type="button"
                onClick={() => setBreakdownMode('sfg20')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  breakdownMode === 'sfg20'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                SFG20
              </button>
            </div>
          </div>

          <Suspense fallback={<ChartSkeleton heightClass="h-52" />}>
            <RiskBreakdownDonut
              slices={distributionSlices}
              totalCount={physicalAssets.length}
              centerLabel={breakdownMode === 'bsria' ? 'Active Assets' : 'SFG20 Total'}
              onSelectSlice={handleDonutDrilldown}
            />
          </Suspense>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {distributionSlices.map((slice) => (
              <button
                key={slice.key}
                type="button"
                onClick={() => handleDonutDrilldown(slice.key)}
                className="w-full py-2 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-xs px-1 rounded"
              >
                <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate">{slice.label}</span>
                </span>
                <span className="flex items-center gap-2.5 font-mono tabular-nums shrink-0">
                  <span className="font-bold text-slate-900 dark:text-white">{slice.count}</span>
                  <span className="text-slate-400 dark:text-slate-500 w-9 text-right">
                    {slice.percent}%
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Row 3: Visual Campus Compliance Grid + Top Plant Systems Horizontal Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left (6 cols): Campus Compliance by Building (Visual Health Grid) */}
        <section className="xl:col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Campus Compliance by Building
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any building to open its filtered plant register.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('risk-intelligence')}
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Risk Heatmap &rarr;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-slate-200/80 dark:bg-slate-800 flex-1">
            {buildingHealth.map((row) => {
              const compliantCount = Math.max(0, row.total - row.overdue);
              const pct = row.total > 0 ? Math.round((compliantCount / row.total) * 100) : 100;
              const onTrackWidth =
                row.total > 0 ? Math.round((Math.max(0, row.total - row.overdue - row.dueSoon) / row.total) * 100) : 100;
              const dueSoonWidth =
                row.total > 0 ? Math.round((row.dueSoon / row.total) * 100) : 0;
              const overdueWidth = Math.max(0, 100 - onTrackWidth - dueSoonWidth);

              return (
                <button
                  key={row.building}
                  type="button"
                  onClick={() => onFilterBuildingInRegister(row.building)}
                  className="bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{row.building}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        {row.total} assets · {row.critical} high/crit
                      </div>
                    </div>
                    <span
                      className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                        pct >= 95
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : pct >= 85
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-500"
                        style={{ width: `${onTrackWidth}%` }}
                      />
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${dueSoonWidth}%` }}
                      />
                      <div
                        className="h-full bg-rose-600"
                        style={{ width: `${overdueWidth}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span className={row.overdue > 0 ? 'text-rose-700 dark:text-rose-400 font-semibold' : ''}>
                        {row.overdue} overdue
                      </span>
                      <span>{row.dueSoon} due ≤30d</span>
                    </div>
                  </div>
                </button>
              );
            })}
            {buildingHealth.length === 0 && (
              <div className="col-span-2 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No building records available yet.
              </div>
            )}
          </div>
        </section>

        {/* Right (6 cols): Top Building Systems Distribution */}
        <section className="xl:col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Top Plant &amp; Building Systems
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inventory concentration by discipline. Orange bars contain overdue PPMs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('table')}
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Full Register &rarr;
            </button>
          </div>

          <Suspense fallback={<ChartSkeleton heightClass="h-56" />}>
            <TopSystemsBarChart
              data={topSystemsData}
              onSelectSystem={(system) => {
                if (onFilterSystemInRegister) {
                  onFilterSystemInRegister(system);
                } else {
                  onNavigateView('table');
                }
              }}
            />
          </Suspense>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A] dark:bg-slate-500" />
                On schedule
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#EA580C]" />
                Has overdue tasks
              </span>
            </div>
            <span className="font-mono tabular-nums">
              {stats.highRiskCount} high/critical campus-wide
            </span>
          </div>
        </section>
      </div>

      {/* Row 4: Actionable Operations Queue + Quick Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left (8 cols): Priority Action Queue */}
        <section className="xl:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Needs Attention Today
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sign off overdue statutory checks, review this month&apos;s contractors, or inspect open callouts.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAttentionTab('overdue')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  attentionTab === 'overdue'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Overdue ({overdueItems.length})
              </button>
              <button
                type="button"
                onClick={() => setAttentionTab('due_month')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  attentionTab === 'due_month'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Due {currentMonthBucket?.shortLabel || 'Month'} ({currentMonthBucket?.totalTasks || 0})
              </button>
              <button
                type="button"
                onClick={() => setAttentionTab('callouts')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  attentionTab === 'callouts'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Reactive &amp; Callouts ({openCallouts.length})
              </button>
            </div>
          </div>

          {/* Tab 1: Overdue Assets */}
          {attentionTab === 'overdue' && (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {overdueItems.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No overdue maintenance tasks
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Every statutory and operational asset in this scope is within its compliance window.
                  </p>
                </div>
              ) : (
                <>
                  {overdueItems.slice(0, 6).map((asset) => (
                    <div
                      key={asset.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <button
                            type="button"
                            onClick={() => onOpenAssetPassport(asset)}
                            className="font-mono text-xs font-bold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                          >
                            {asset.assetCode}
                          </button>
                          <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {asset.assetDescription}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span
                            className={`compliance-status-badge inline-flex items-center px-1.5 py-0.5 rounded font-semibold border ${
                              asset.sfg20Tier === 'Statutory'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                                : asset.sfg20Tier === 'Mandatory'
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {asset.sfg20Tier}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{asset.building || 'General Campus'}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`risk-score-indicator inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono tabular-nums font-semibold border ${
                              asset.bsriaRisk === 'Critical'
                                ? 'risk-score-critical bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                                : asset.bsriaRisk === 'High'
                                ? 'risk-score-high bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                                : asset.bsriaRisk === 'Medium'
                                ? 'risk-score-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                : 'risk-score-low bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                            }`}
                          >
                            <span
                              className={`risk-score-dot w-1.5 h-1.5 rounded-full shrink-0 ${
                                asset.bsriaRisk === 'Critical'
                                  ? 'bg-rose-600 dark:bg-rose-400'
                                  : asset.bsriaRisk === 'High'
                                  ? 'bg-amber-500'
                                  : asset.bsriaRisk === 'Medium'
                                  ? 'bg-slate-500 dark:bg-slate-400'
                                  : 'bg-emerald-500'
                              }`}
                            />
                            <span>
                              BSRIA {asset.bsriaRisk}
                              {asset.bsriaScore ? ` (${asset.bsriaScore})` : ''}
                            </span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{asset.assignedTo || 'Unassigned'}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-3 shrink-0">
                        <JobStatusStepper
                          status={asset.assetStatus === 'Under Repair' ? 'in_progress' : 'scheduled'}
                          jobType="ppm"
                          isOverdue={true}
                          compact
                        />
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-xs font-mono font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                              Due {formatDateUk(asset.nextDueDate)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {asset.ppmFrequency || 'Scheduled'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onCompletePpmAsset(asset)}
                            className="px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Sign Off
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Showing {Math.min(6, overdueItems.length)} of {overdueItems.length} overdue items
                    </span>
                    <button
                      type="button"
                      onClick={onFilterOverdueInRegister}
                      className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                    >
                      <span>View all overdue in Register</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 2: Servicing Companies Due This Month */}
          {attentionTab === 'due_month' && (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {!currentMonthBucket || currentMonthBucket.groups.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <CalendarRange className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No PPM visits scheduled for {currentMonthBucket?.fullLabel || 'this month'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateView('ppm-schedule')}
                    className="text-xs font-semibold text-[#EA580C] hover:underline cursor-pointer"
                  >
                    Inspect rolling 12-month schedule
                  </button>
                </div>
              ) : (
                <>
                  {currentMonthBucket.groups.slice(0, 6).map((group) => (
                    <div
                      key={group.key}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {group.displayName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                            {group.taskCount} task{group.taskCount === 1 ? '' : 's'}
                          </span>
                          {group.statutoryCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-rose-700 dark:text-rose-400 font-semibold font-mono tabular-nums">
                                {group.statutoryCount} statutory
                              </span>
                            </>
                          )}
                          {group.overdueCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-rose-700 dark:text-rose-400 font-mono tabular-nums">
                                {group.overdueCount} overdue
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{group.tradeCategory}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigateView('ppm-schedule')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Manage Schedule</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {currentMonthBucket.groups.length} servicing groups in {currentMonthBucket.fullLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateView('ppm-schedule')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                    >
                      <span>Open Calendar &amp; 12-Month Matrix</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Tab 3: Open Reactive Callouts */}
          {attentionTab === 'callouts' && (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {openCallouts.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Zero open contractor callouts
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    All logged breakdowns have been resolved and closed.
                  </p>
                </div>
              ) : (
                <>
                  {openCallouts.slice(0, 6).map((callout) => {
                    const linkedAsset = findAssetForCallout(callout, homeAssetIndex, { allowFallback: true });
                    return (
                    <div
                      key={callout.id}
                      onClick={() => onOpenCalloutDetail(callout)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenCalloutDetail(callout);
                        }
                      }}
                      className="w-full text-left px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                            {callout.referenceNumber}
                          </span>
                          {linkedAsset ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenAssetPassport(linkedAsset);
                              }}
                              className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 cursor-pointer"
                              title={`Open Asset Card for ${linkedAsset.assetCode} (${linkedAsset.assetDescription})`}
                            >
                              {linkedAsset.assetCode || callout.assetCode}
                            </button>
                          ) : callout.assetCode ? (
                            <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                              {callout.assetCode}
                            </span>
                          ) : null}
                          <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {callout.defectDescription || callout.assetDescription}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-semibold ${
                              callout.priority === 'Emergency'
                                ? 'text-rose-700 dark:text-rose-400'
                                : callout.priority === 'Urgent'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {callout.priority}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{callout.building || 'General Campus'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{callout.contractorName || 'In-House Estates'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <JobStatusStepper
                          status={getCalloutStepperStatus(callout)}
                          jobType="reactive"
                          isOverdue={isReactiveJobSlaOverdue({
                            status: callout.status,
                            urgency: callout.priority,
                            createdAt: callout.calloutDateTime,
                          })}
                          compact
                        />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </div>
                    </div>
                    );
                  })}
                  <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {openCallouts.length} active callout{openCallouts.length === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateView('reactive')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
                    >
                      <span>Open Reactive &amp; Callouts</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Right (4 cols): My Jobs + 24/7 Emergency Lines + Quick Shortcuts */}
        <div className="xl:col-span-4 space-y-6">
          {/* My Jobs Snapshot */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  My Jobs Snapshot
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Private to your signed-in account
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewPersonalJob}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activePersonalJobs.length === 0 ? (
                <div className="p-5 text-center space-y-1.5">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Your private board is clear
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Track personal snagging, quotes, or plant-room checks here.
                  </p>
                </div>
              ) : (
                activePersonalJobs.slice(0, 4).map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => onNavigateView('my-jobs')}
                    className="w-full text-left px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                      {job.title}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {formatPersonalStageLabel(job.stage)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{job.priority}</span>
                      {job.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDateUk(job.dueDate)}</span>
                        </>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onNavigateView('my-jobs')}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
              >
                <span>Open 4-Column Kanban Board</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* 24/7 Emergency Escalation Contacts */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  24/7 Servicing Contacts
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Direct out-of-hours escalation lines
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenEmergencyDirectory}
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                All Contacts &rarr;
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {emergencyContractors.map((vendor) => (
                <div
                  key={vendor.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {vendor.companyName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {vendor.tradeCategory || 'Specialist Contractor'}
                    </div>
                  </div>
                  <a
                    href={`tel:${(vendor.emergencyPhone || vendor.officePhone || '').replace(/\s+/g, '')}`}
                    className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    {vendor.emergencyPhone || vendor.officePhone}
                  </a>
                </div>
              ))}
              {emergencyContractors.length === 0 && (
                <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  Add contractors under More &rarr; Contractors &amp; Suppliers to display 24/7 hotlines here.
                </div>
              )}
            </div>
          </section>

          {/* Direct Workspace Shortcuts */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
              Quick Workspace Tools
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigateView('ppm-schedule')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <CalendarRange className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  PPM Calendar
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('risk-intelligence')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <Activity className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Risk Heatmap
                </span>
              </button>

              <button
                type="button"
                onClick={onExportPdf}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  PDF Audit Pack
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('contractors')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Contractors &amp; Suppliers
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('audit-trail')}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Audit Trail
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenFrameworkGuide}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Standards
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenUserGuide}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  SOP Guide
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
        </>
      )}
    </div>
  );
});

HomeOverviewView.displayName = 'HomeOverviewView';
