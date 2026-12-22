import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ExternalLink,
  Maximize2,
  Minimize2,
  Phone,
  PhoneCall,
  Play,
  Plus,
  Search,
  ShieldAlert,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type {
  AssetItem,
  BSRIARisk,
  CalloutRecord,
  ContractorSupplier,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { formatDateUk } from '../ppm/ppmScheduleTypes';
import { buildAssetLookupIndex, findAssetForCallout } from '../../utils/calloutAssetLink';
import {
  JobStatusStepper,
  getCalloutStepperStatus,
  isReactiveJobSlaOverdue,
  type JobStepperType,
} from '../shared/JobStatusStepper';
import { getTodayIsoDate } from '../../utils/ppmCompletion';

export interface DailyWorkHubProps {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  personalJobs: PersonalJob[];
  selectedBuilding: string;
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
  onCompletePpmAsset: (asset: AssetItem) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenAssetBreakdownAudit?: (
    asset: AssetItem,
    options?: { calloutId?: string | null; reactiveJobId?: string | null }
  ) => void;
  onOpenCalloutDetail: (callout: CalloutRecord) => void;
  onOpenUpdateCallout?: (callout: CalloutRecord) => void;
  onQuickSaveCallout?: (callout: CalloutRecord) => void;
  onStartReactiveJob?: (job: ReactiveBreakdownJob) => Promise<void> | void;
  onCompleteReactiveJob?: (job: ReactiveBreakdownJob) => Promise<void> | void;
  currentUserDisplayName: string;
  onNavigateView: (
    view: 'home' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'reactive' | 'callouts' | 'my-jobs'
  ) => void;
}

type QueueFilter = 'all' | 'ppm' | 'callout' | 'my-job';

interface UnifiedWorkItem {
  key: string;
  kind: 'ppm' | 'callout' | 'my-job';
  title: string;
  subtitle: string;
  typeLabel: string;
  urgencyLabel: string;
  urgencyTone: 'danger' | 'warning' | 'neutral' | 'info';
  building: string;
  location: string;
  ownerLabel: string;
  ownerPhone?: string;
  dueLabel: string;
  dueSubLabel: string;
  requirementLabel: string;
  notes: string;
  stepIndex: 0 | 1 | 2; // 0 = To Do / Due, 1 = Running / In Progress, 2 = Completed
  stepLabels: [string, string, string];
  stepperStatus: string;
  stepperJobType: JobStepperType;
  stepperOverdue: boolean;
  stepperHint?: string;
  sortScore: number;
  asset?: AssetItem;
  callout?: CalloutRecord;
  reactiveJob?: ReactiveBreakdownJob;
  personalJob?: PersonalJob;
}

const BSRIA_RANK: Record<BSRIARisk, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function getDaysUntil(iso?: string): number | null {
  if (!iso || iso === 'Unscheduled') return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  return Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatHumanDue(iso?: string): { primary: string; secondary: string; isOverdue: boolean } {
  const days = getDaysUntil(iso);
  if (days === null) {
    return { primary: 'Not scheduled', secondary: 'Set date when ready', isOverdue: false };
  }
  if (days < 0) {
    const overdueDays = Math.abs(days);
    return {
      primary: `${overdueDays} day${overdueDays === 1 ? '' : 's'} overdue`,
      secondary: `Was due ${formatDateUk(iso)}`,
      isOverdue: true,
    };
  }
  if (days === 0) {
    return { primary: 'Due today', secondary: formatDateUk(iso), isOverdue: false };
  }
  if (days === 1) {
    return { primary: 'Due tomorrow', secondary: formatDateUk(iso), isOverdue: false };
  }
  return {
    primary: `Due in ${days} days`,
    secondary: formatDateUk(iso),
    isOverdue: false,
  };
}

export const DailyWorkHub: React.FC<DailyWorkHubProps> = ({
  assets,
  contractors,
  callouts,
  reactiveJobs = [],
  personalJobs,
  selectedBuilding,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenNewPersonalJob,
  onQuickCreatePersonalJob,
  onMovePersonalJobStage,
  onOpenEditPersonalJob,
  onCompletePpmAsset,
  onOpenAssetPassport,
  onOpenAssetBreakdownAudit,
  onOpenCalloutDetail,
  onOpenUpdateCallout,
  onQuickSaveCallout,
  onStartReactiveJob,
  onCompleteReactiveJob,
  currentUserDisplayName,
  onNavigateView,
}) => {
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(8);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState<boolean>(false);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [quickJobTitle, setQuickJobTitle] = useState<string>('');
  const [quickJobPriority, setQuickJobPriority] = useState<PersonalJobPriority>('Medium');
  const [sessionCompletedCount, setSessionCompletedCount] = useState<number>(0);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const contractorPhoneByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of contractors) {
      const phone = c.emergencyPhone || c.officePhone;
      if (c.companyName && phone) {
        map.set(c.companyName.toLowerCase().trim(), phone);
      }
    }
    return map;
  }, [contractors]);

  // Build unified, calmly prioritized queue of work that actually needs attention
  const allWorkItems = useMemo<UnifiedWorkItem[]>(() => {
    const items: UnifiedWorkItem[] = [];

    // 1. Open Reactive Callouts (highest urgency)
    const hubAssetIndex = buildAssetLookupIndex(assets);
    const openCalloutIds = new Set<string>();
    for (const c of callouts) {
      if (c.status === 'closed') continue;
      openCalloutIds.add(c.id);
      const bldg = c.building?.trim() || 'General Campus';
      if (selectedBuilding !== 'ALL' && bldg !== selectedBuilding) continue;

      const linkedAsset = findAssetForCallout(c, hubAssetIndex, { allowFallback: true }) || undefined;
      const displayAssetCode = linkedAsset?.assetCode || c.assetCode || 'Site Fault';

      const urgencyScore =
        c.priority === 'Emergency' ? 10 : c.priority === 'Urgent' ? 25 : 55;
      const tone: UnifiedWorkItem['urgencyTone'] =
        c.priority === 'Emergency'
          ? 'danger'
          : c.priority === 'Urgent'
          ? 'warning'
          : 'info';

      const stepIndex: 0 | 1 | 2 =
        c.status === 'ongoing' || c.contractorAttended ? 1 : 0;

      const loggedDate = c.calloutDateTime
        ? new Date(c.calloutDateTime).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
          })
        : 'Recent';

      const ownerDisplay = c.assignedEngineerName
        ? `${c.assignedEngineerName} (In-House)`
        : c.contractorName || 'In-House Estates';

      items.push({
        key: `callout:${c.id}`,
        kind: 'callout',
        title: c.defectDescription || linkedAsset?.assetDescription || c.assetDescription || 'Reactive Maintenance Callout',
        subtitle: `${c.referenceNumber} · ${displayAssetCode}`,
        typeLabel:
          c.assignmentType === 'in_house' || c.assignedEngineerName
            ? 'Reactive Job'
            : 'Reactive Callout',
        urgencyLabel: `${c.priority} · ${c.status === 'ongoing' ? 'In Progress' : 'Open'}`,
        urgencyTone: tone,
        building: bldg,
        location: c.location || linkedAsset?.location || c.assetDescription || 'See callout details',
        ownerLabel: ownerDisplay,
        ownerPhone:
          c.contractorPhone ||
          contractorPhoneByName.get((c.contractorName || '').toLowerCase().trim()),
        dueLabel: c.nextScheduledVisit
          ? `Visit ${formatDateUk(c.nextScheduledVisit)}`
          : `Logged ${loggedDate}`,
        dueSubLabel: c.contractorAttended
          ? `Attended${c.attendingEngineerName || c.assignedEngineerName ? ` by ${c.attendingEngineerName || c.assignedEngineerName}` : ''}`
          : c.assignedEngineerName
          ? `Assigned to ${c.assignedEngineerName}`
          : 'Awaiting engineer attendance',
        requirementLabel: c.temporaryMitigations
          ? `Safety note: ${c.temporaryMitigations}`
          : `${c.tradeCategory || 'Reactive'} breakdown response`,
        notes:
          c.engineerNotes ||
          c.unresolvedReason ||
          c.partsRequired ||
          c.defectDescription ||
          'No additional field notes recorded yet.',
        stepIndex,
        stepLabels: ['Logged', 'In Progress', 'Resolved'],
        stepperStatus: getCalloutStepperStatus(c),
        stepperJobType: 'reactive',
        stepperOverdue: isReactiveJobSlaOverdue({
          status: c.status,
          urgency: c.priority,
          createdAt: c.calloutDateTime,
        }),
        stepperHint: c.partsRequired ? `Parts: ${c.partsRequired}` : c.unresolvedReason || undefined,
        sortScore: urgencyScore,
        asset: linkedAsset,
        callout: c,
      });
    }

    // 1b. Open Reactive Breakdown Jobs (deduplicated against open callouts)
    for (const rj of reactiveJobs) {
      if (rj.status === 'completed') continue;
      if (rj.escalatedCalloutId && openCalloutIds.has(rj.escalatedCalloutId)) continue;
      if (rj.id.startsWith('callout-') && openCalloutIds.has(rj.id.slice('callout-'.length))) continue;

      const bldg = rj.site?.trim() || 'General Campus';
      if (selectedBuilding !== 'ALL' && bldg !== selectedBuilding) continue;

      const linkedAsset = rj.assetId
        ? assets.find((a) => a.id === rj.assetId)
        : rj.assetCode
        ? assets.find((a) => a.assetCode.toLowerCase() === rj.assetCode!.toLowerCase())
        : undefined;

      const urgencyScore =
        rj.urgency === 'Emergency' ? 12 : rj.urgency === 'Urgent' ? 28 : 58;
      const tone: UnifiedWorkItem['urgencyTone'] =
        rj.urgency === 'Emergency'
          ? 'danger'
          : rj.urgency === 'Urgent'
          ? 'warning'
          : 'info';

      const loggedDate = rj.createdAt
        ? new Date(rj.createdAt).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
          })
        : 'Recent';

      const latestNote = rj.notes.length > 0 ? rj.notes[rj.notes.length - 1].text : '';

      items.push({
        key: `reactive:${rj.id}`,
        kind: 'callout',
        title: rj.description,
        subtitle: `${rj.referenceNumber} · ${rj.assetCode || rj.category}`,
        typeLabel: 'Reactive Job',
        urgencyLabel: `${rj.urgency} · ${rj.status === 'ongoing' ? (rj.isPaused ? 'Paused' : 'In Progress') : 'Reported'}`,
        urgencyTone: tone,
        building: bldg,
        location: rj.location || 'General Area',
        ownerLabel: rj.assignedEngineerName || 'Unassigned (Open Queue)',
        dueLabel: `Logged ${loggedDate}`,
        dueSubLabel: rj.status === 'ongoing'
          ? rj.isPaused
            ? `Paused${rj.pauseReason ? ` · ${rj.pauseReason}` : ''}`
            : `In progress${rj.assignedEngineerName ? ` by ${rj.assignedEngineerName}` : ''}`
          : rj.assignedEngineerName
          ? `Assigned to ${rj.assignedEngineerName}`
          : 'Ready to claim or assign',
        requirementLabel: `${rj.category} reactive breakdown`,
        notes: latestNote || rj.description,
        stepIndex: rj.status === 'ongoing' ? 1 : 0,
        stepLabels: ['Reported', 'Ongoing', 'Completed'],
        stepperStatus: rj.status === 'ongoing' && rj.isPaused ? 'paused' : rj.status,
        stepperJobType: 'reactive',
        stepperOverdue: isReactiveJobSlaOverdue(rj),
        stepperHint: rj.isPaused ? rj.pauseReason || 'On Hold' : undefined,
        sortScore: urgencyScore,
        asset: linkedAsset,
        reactiveJob: rj,
      });
    }

    // 2. Active Personal Jobs (things the user is actively working through)
    for (const j of personalJobs) {
      if (j.stage === 'completed') continue;
      const bldg = j.linkedBuilding?.trim() || 'Personal Task';
      if (
        selectedBuilding !== 'ALL' &&
        j.linkedBuilding &&
        j.linkedBuilding.trim() !== selectedBuilding
      ) {
        continue;
      }

      const priorityScore =
        j.priority === 'Urgent'
          ? 20
          : j.priority === 'High'
          ? 35
          : j.priority === 'Medium'
          ? 65
          : 85;
      const due = formatHumanDue(j.dueDate);
      const stepIndex: 0 | 1 | 2 = j.stage === 'aware' ? 0 : 1;

      items.push({
        key: `my-job:${j.id}`,
        kind: 'my-job',
        title: j.title,
        subtitle: j.linkedAssetCode ? `Linked to ${j.linkedAssetCode}` : 'Personal Worklist',
        typeLabel: 'My Job',
        urgencyLabel: `${j.priority} · ${
          j.stage === 'aware' ? 'To Do' : j.stage === 'started' ? 'Started' : 'In Progress'
        }`,
        urgencyTone:
          j.priority === 'Urgent' || due.isOverdue
            ? 'danger'
            : j.priority === 'High'
            ? 'warning'
            : 'info',
        building: bldg,
        location: j.linkedAssetCode ? `Asset ${j.linkedAssetCode}` : 'General site task',
        ownerLabel: currentUserDisplayName || 'You',
        dueLabel: due.primary,
        dueSubLabel: due.secondary,
        requirementLabel:
          j.stage === 'aware'
            ? 'Ready to start when you are'
            : 'Currently underway — tick off once finished',
        notes: j.notes || 'No extra notes added. Use Edit to jot down steps or quotes.',
        stepIndex,
        stepLabels: ['To Do', 'In Progress', 'Completed'],
        stepperStatus: j.stage,
        stepperJobType: 'other',
        stepperOverdue: due.isOverdue,
        sortScore: due.isOverdue ? Math.min(priorityScore, 30) : priorityScore,
        personalJob: j,
      });
    }

    // 3. Overdue & Due-Soon (≤30 days) Scheduled PPM Maintenance
    const currentMonthId = getTodayIsoDate().slice(0, 7);
    for (const a of assets) {
      if (
        a.isVirtualParent ||
        a.assetStatus === 'Decommissioned' ||
        a.assetStatus === 'Redundant' ||
        a.assetStatus === 'Inactive'
      ) {
        continue;
      }
      const bldg = a.building?.trim() || 'General Campus';
      if (selectedBuilding !== 'ALL' && bldg !== selectedBuilding) continue;

      const daysUntil = getDaysUntil(a.nextDueDate);
      if (daysUntil === null || daysUntil > 30) continue;

      const isOverdue = daysUntil < 0;
      const isCurrentMonthDue = Boolean(a.nextDueDate && a.nextDueDate.startsWith(currentMonthId));
      const due = formatHumanDue(a.nextDueDate);
      const tierRank = a.sfg20Tier === 'Statutory' ? 0 : a.sfg20Tier === 'Mandatory' ? 12 : 24;
      const riskBonus = 5 - (BSRIA_RANK[a.bsriaRisk] || 1);
      const sortScore = (isOverdue ? 32 : 70) + tierRank + riskBonus;

      items.push({
        key: `ppm:${a.id}`,
        kind: 'ppm',
        title: a.assetDescription || a.assetCode,
        subtitle: `${a.assetCode} · ${a.ppmFrequency || 'Scheduled'} PPM`,
        typeLabel: isOverdue ? 'Overdue PPM' : isCurrentMonthDue ? 'Ongoing PPM' : 'Due Soon PPM',
        urgencyLabel: `${a.sfg20Tier} · ${isOverdue ? 'Overdue' : isCurrentMonthDue ? 'Ongoing' : 'Due Soon'}`,
        urgencyTone: isOverdue
          ? a.sfg20Tier === 'Statutory'
            ? 'danger'
            : 'warning'
          : isCurrentMonthDue
          ? 'info'
          : 'neutral',
        building: bldg,
        location: a.location || 'Main plant / building area',
        ownerLabel: a.assignedTo || 'In-House Estates',
        ownerPhone: contractorPhoneByName.get((a.assignedTo || '').toLowerCase().trim()),
        dueLabel: due.primary,
        dueSubLabel: `${a.ppmFrequency || 'Scheduled'} · ${due.secondary}`,
        requirementLabel:
          a.permitRequired && a.permitRequired !== 'None'
            ? `${a.sfg20Tier} check · Permit: ${a.permitRequired}`
            : `${a.sfg20Tier} planned maintenance (${a.estimatedHours ? `${a.estimatedHours}h est.` : 'Standard visit'})`,
        notes:
          a.maintenanceNotes ||
          'Complete standard SFG20 preventive inspection and sign off to schedule the next service date.',
        stepIndex: isCurrentMonthDue || a.assetStatus === 'Under Repair' ? 1 : 0,
        stepLabels: ['Due for Service', 'Inspection', 'Signed Off'],
        stepperStatus: isCurrentMonthDue || a.assetStatus === 'Under Repair' ? 'in_progress' : 'scheduled',
        stepperJobType: 'ppm',
        stepperOverdue: isOverdue,
        sortScore,
        asset: a,
      });
    }

    return items.sort((a, b) => a.sortScore - b.sortScore);
  }, [assets, callouts, reactiveJobs, personalJobs, selectedBuilding, contractorPhoneByName, currentUserDisplayName]);

  const counts = useMemo(() => {
    let ppm = 0;
    let callout = 0;
    let myJob = 0;
    for (const item of allWorkItems) {
      if (item.kind === 'ppm') ppm += 1;
      else if (item.kind === 'callout') callout += 1;
      else myJob += 1;
    }
    return { all: allWorkItems.length, ppm, callout, myJob };
  }, [allWorkItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allWorkItems.filter((item) => {
      if (queueFilter !== 'all' && item.kind !== queueFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.subtitle} ${item.building} ${item.location} ${item.ownerLabel}`
        .toLowerCase()
        .includes(q);
    });
  }, [allWorkItems, queueFilter, searchQuery]);

  // Keep selected item valid and automatically advance to next job when an item is completed
  useEffect(() => {
    if (filteredItems.length === 0) {
      setSelectedKey(null);
      return;
    }
    if (!selectedKey || !filteredItems.some((item) => item.key === selectedKey)) {
      setSelectedKey(filteredItems[0].key);
      setShowTechnicalDetails(false);
    }
  }, [filteredItems, selectedKey]);

  const selectedIndex = useMemo(() => {
    if (!selectedKey) return -1;
    return filteredItems.findIndex((i) => i.key === selectedKey);
  }, [filteredItems, selectedKey]);

  const activeItem = selectedIndex >= 0 ? filteredItems[selectedIndex] : null;

  const showToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => {
      setActionToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickJobTitle.trim();
    if (!cleaned) return;
    if (onQuickCreatePersonalJob) {
      const todayIso = new Date().toISOString().slice(0, 10);
      onQuickCreatePersonalJob({
        title: cleaned,
        stage: 'aware',
        priority: quickJobPriority,
        dueDate: todayIso,
        linkedBuilding: selectedBuilding !== 'ALL' ? selectedBuilding : undefined,
      });
      setQuickJobTitle('');
      setQueueFilter('all');
      showToast(`Created job "${cleaned}"`);
    } else {
      onOpenNewPersonalJob();
    }
  };

  const handleStepNext = () => {
    if (filteredItems.length <= 1 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % filteredItems.length;
    setSelectedKey(filteredItems[nextIdx].key);
    setShowTechnicalDetails(false);
  };

  const handleStepPrev = () => {
    if (filteredItems.length <= 1 || selectedIndex < 0) return;
    const prevIdx = (selectedIndex - 1 + filteredItems.length) % filteredItems.length;
    setSelectedKey(filteredItems[prevIdx].key);
    setShowTechnicalDetails(false);
  };

  const handleAdvancePersonalJob = (job: PersonalJob, nextStage: PersonalJobStage) => {
    if (!onMovePersonalJobStage) {
      onNavigateView('my-jobs');
      return;
    }
    onMovePersonalJobStage(job.id, nextStage);
    if (nextStage === 'completed') {
      setSessionCompletedCount((c) => c + 1);
      showToast(`Completed "${job.title}" — moving to next job`);
    } else {
      showToast(`Moved "${job.title}" to In Progress`);
    }
  };

  const handleQuickMarkCalloutAttended = (callout: CalloutRecord) => {
    if (!onQuickSaveCallout) {
      onOpenUpdateCallout?.(callout);
      return;
    }
    const nowIso = new Date().toISOString();
    onQuickSaveCallout({
      ...callout,
      contractorAttended: true,
      attendedDateTime: callout.attendedDateTime || nowIso,
      status: callout.status === 'active' ? 'ongoing' : callout.status,
      updatedAt: nowIso,
      updatedBy: currentUserDisplayName,
    });
    showToast(`Marked ${callout.referenceNumber} as in progress`);
  };

  const handleQuickCloseCallout = (callout: CalloutRecord) => {
    if (!onQuickSaveCallout) {
      onOpenUpdateCallout?.(callout);
      return;
    }
    const nowIso = new Date().toISOString();
    onQuickSaveCallout({
      ...callout,
      contractorAttended: true,
      attendedDateTime: callout.attendedDateTime || nowIso,
      isResolved: true,
      status: 'closed',
      resolvedDateTime: nowIso,
      resolutionNotes:
        callout.resolutionNotes ||
        `Resolved and signed off via Daily Work Hub by ${currentUserDisplayName}.`,
      signedOffBy: currentUserDisplayName,
      updatedAt: nowIso,
      updatedBy: currentUserDisplayName,
    });
    setSessionCompletedCount((c) => c + 1);
    showToast(`Closed ${callout.referenceNumber} — moving to next job`);
  };

  const handleQuickStartReactiveJob = async (job: ReactiveBreakdownJob) => {
    if (!onStartReactiveJob) {
      onNavigateView('reactive');
      return;
    }
    await onStartReactiveJob(job);
    showToast(`Marked ${job.referenceNumber} as in progress`);
  };

  const handleQuickCloseReactiveJob = async (job: ReactiveBreakdownJob) => {
    if (!onCompleteReactiveJob) {
      onNavigateView('reactive');
      return;
    }
    await onCompleteReactiveJob(job);
    setSessionCompletedCount((c) => c + 1);
    showToast(`Resolved & closed ${job.referenceNumber} — moving to next job`);
  };

  const visibleItems = filteredItems.slice(0, visibleLimit);

  return (
    <div id="daily-work-hub" className="space-y-5">
      {/* Gentle Session Feedback Toast */}
      {actionToast && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3 text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-200 animate-fadeIn"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{actionToast}</span>
          </span>
          <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-300 shrink-0">
            {sessionCompletedCount} cleared this session
          </span>
        </div>
      )}

      {/* Calm Quick-Create Bar: Create Any Job in 2 Seconds */}
      {!isFocusMode && (
        <section
          aria-label="Quick create work"
          className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <form onSubmit={handleQuickAddSubmit} className="flex-1 flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Plus className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="quick-add-job-input" className="sr-only">
                  Quickly add a new job to your worklist
                </label>
                <input
                  id="quick-add-job-input"
                  type="text"
                  value={quickJobTitle}
                  onChange={(e) => setQuickJobTitle(e.target.value)}
                  placeholder="Add a quick job to work through (e.g. Inspect Basement B2 booster pressure)..."
                  className="w-full h-11 pl-10 pr-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#EA580C] dark:focus:border-orange-500 transition-colors"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="quick-add-job-priority" className="sr-only">
                  Job priority
                </label>
                <select
                  id="quick-add-job-priority"
                  value={quickJobPriority}
                  onChange={(e) => setQuickJobPriority(e.target.value as PersonalJobPriority)}
                  className="h-11 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#EA580C] cursor-pointer"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>

                <button
                  type="submit"
                  disabled={!quickJobTitle.trim()}
                  className="h-11 px-4 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  Add Job
                </button>
              </div>
            </form>

            <div className="hidden lg:block h-7 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenNewCallout}
                className="h-11 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Log Breakdown</span>
              </button>
              <button
                type="button"
                onClick={onOpenNewAsset}
                className="h-11 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                <span>Add Asset</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Calm Filter & Progress Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Segmented Queue Tabs */}
        <div
          role="tablist"
          aria-label="Filter active work queue"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start"
        >
          {(
            [
              { id: 'all', label: 'All Work', count: counts.all },
              { id: 'callout', label: 'Breakdowns', count: counts.callout },
              { id: 'my-job', label: 'My Jobs', count: counts.myJob },
              { id: 'ppm', label: 'Due PPMs', count: counts.ppm },
            ] as const
          ).map((tab) => {
            const isActive = queueFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setQueueFilter(tab.id);
                  setVisibleLimit(8);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-75">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + One-by-One Focus Mode Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="work-hub-search" className="sr-only">
              Search active jobs
            </label>
            <input
              id="work-hub-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by room, asset, or job..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFocusMode((prev) => !prev)}
            className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              isFocusMode
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            title="Show one job at a time without surrounding list distractions"
          >
            {isFocusMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Focus Mode</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Focus One-by-One</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Calm Workbench: Left Queue + Right Step-by-Step Job Runner */}
      {filteredItems.length === 0 ? (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {searchQuery.trim()
              ? 'No matching jobs found'
              : 'All caught up — zero urgent jobs waiting'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {searchQuery.trim()
              ? 'Try clearing your search or switching tabs above.'
              : 'There are no open breakdowns, active personal jobs, or due-soon PPM checks in this view.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            {searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setQueueFilter('all');
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
              >
                Clear Filter
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenNewPersonalJob}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] cursor-pointer"
                >
                  Create New Job
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('ppm-schedule')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  View Full 12-Month Schedule
                </button>
              </>
            )}
          </div>
        </section>
      ) : (
        <div
          className={
            isFocusMode
              ? 'max-w-3xl mx-auto'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
          }
        >
          {/* Left Column: Calm Scannable Queue */}
          {!isFocusMode && (
            <section
              aria-label="Job queue"
              className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Up Next
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Showing {visibleItems.length} of {filteredItems.length}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleItems.map((item) => {
                  const isSelected = item.key === activeItem?.key;
                  const toneText =
                    item.urgencyTone === 'danger'
                      ? 'text-rose-700 dark:text-rose-400'
                      : item.urgencyTone === 'warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : item.urgencyTone === 'info'
                      ? 'text-sky-700 dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400';

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setSelectedKey(item.key);
                        setShowTechnicalDetails(false);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer space-y-1 ${
                        isSelected
                          ? 'bg-slate-100/90 dark:bg-slate-800/80'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-semibold ${toneText}`}>
                          {item.typeLabel} · {item.urgencyLabel}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {item.dueLabel}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {item.title}
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="truncate">
                          {item.building} · {item.ownerLabel}
                        </span>
                        {isSelected && (
                          <ArrowRight className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400 shrink-0" />
                        )}
                      </div>

                      <div className="pt-1">
                        <JobStatusStepper
                          status={item.stepperStatus}
                          jobType={item.stepperJobType}
                          isOverdue={item.stepperOverdue}
                          compact
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredItems.length > visibleLimit && (
                <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {filteredItems.length - visibleLimit} more in queue
                  </span>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 10)}
                    className="font-semibold text-slate-900 dark:text-white hover:text-[#EA580C] dark:hover:text-orange-400 cursor-pointer"
                  >
                    Show 10 more
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Right Column: Step-by-Step Active Job Runner */}
          {activeItem && (
            <section
              aria-label="Selected job workspace"
              className={`${
                isFocusMode ? '' : 'lg:col-span-7'
              } rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden`}
            >
              {/* Top Bar: Queue Position + Prev/Next Stepper */}
              <div className="px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {activeItem.typeLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Job {selectedIndex + 1} of {filteredItems.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleStepPrev}
                    disabled={filteredItems.length <= 1}
                    className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    title="Previous job in queue"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStepNext}
                    disabled={filteredItems.length <= 1}
                    className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    title="Skip to next job in queue"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Body: Calm, Generous Spacing */}
              <div className="p-5 sm:p-6 space-y-6">
                {/* Title + Plain-Language Status */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        activeItem.urgencyTone === 'danger'
                          ? 'text-rose-700 dark:text-rose-400'
                          : activeItem.urgencyTone === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {activeItem.urgencyLabel}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      /
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {activeItem.subtitle}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white leading-snug [text-wrap:balance]">
                    {activeItem.title}
                  </h2>
                </div>

                {/* Full Labeled Horizontal Job Status Stepper */}
                <div className="rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 px-3 py-3">
                  <JobStatusStepper
                    status={activeItem.stepperStatus}
                    jobType={activeItem.stepperJobType}
                    isOverdue={activeItem.stepperOverdue}
                    statusHint={activeItem.stepperHint}
                  />
                </div>

                {/* 4 Essential Facts Only (Zero Overload) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-slate-100 dark:border-slate-800">
                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Where</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {activeItem.building}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeItem.location}
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Assigned To</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {activeItem.ownerLabel}
                    </div>
                    {activeItem.ownerPhone ? (
                      <a
                        href={`tel:${activeItem.ownerPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#EA580C] dark:text-orange-400 hover:underline"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{activeItem.ownerPhone}</span>
                      </a>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Internal / assigned owner
                      </div>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                      <span>Timing</span>
                    </div>
                    <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {activeItem.dueLabel}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeItem.dueSubLabel}
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Requirement &amp; Safety</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {activeItem.requirementLabel}
                    </div>
                  </div>
                </div>

                {/* Clear What-To-Do Notes */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Work Instructions &amp; Notes
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeItem.notes}
                  </p>
                </div>

                {/* Progressive Disclosure: Technical Metadata Hidden Until Needed */}
                {activeItem.asset && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowTechnicalDetails((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      {showTechnicalDetails ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {showTechnicalDetails
                          ? 'Hide technical specs'
                          : 'Show technical specs (SFG20, BSRIA, Cost Centre)'}
                      </span>
                    </button>

                    {showTechnicalDetails && (
                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <div className="text-slate-400">System</div>
                          <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                            {activeItem.asset.assetSystem}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">SFG20 Code</div>
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {activeItem.asset.sfg20Code || '—'} ({activeItem.asset.sfg20Tier})
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">BSRIA Risk</div>
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {activeItem.asset.bsriaRisk}
                            {activeItem.asset.bsriaScore ? ` (${activeItem.asset.bsriaScore}/25)` : ''}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Last Completed</div>
                          <div className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                            {activeItem.asset.lastCompletedDate
                              ? formatDateUk(activeItem.asset.lastCompletedDate)
                              : 'Not recorded'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Unmistakable Action Bar: Run & Complete Right Here */}
              <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3">
                {/* Primary Run / Complete Actions by Job Type */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {activeItem.kind === 'ppm' && activeItem.asset && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onCompletePpmAsset(activeItem.asset!);
                          setSessionCompletedCount((c) => c + 1);
                        }}
                        className="h-10 inline-flex items-center gap-2 px-5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Complete &amp; Sign Off PPM</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAssetPassport(activeItem.asset!)}
                        className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Asset Passport</span>
                      </button>
                    </>
                  )}

                  {activeItem.kind === 'callout' && activeItem.callout && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleQuickCloseCallout(activeItem.callout!)}
                        className="h-10 inline-flex items-center gap-2 px-5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Resolved &amp; Close</span>
                      </button>
                      {(activeItem.callout.status === 'active' || !activeItem.callout.contractorAttended) && (
                        <button
                          type="button"
                          onClick={() => handleQuickMarkCalloutAttended(activeItem.callout!)}
                          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-lg text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Mark In Progress</span>
                        </button>
                      )}
                      {activeItem.asset && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAssetBreakdownAudit
                              ? onOpenAssetBreakdownAudit(activeItem.asset!, {
                                  calloutId: activeItem.callout?.id ?? null,
                                })
                              : onOpenAssetPassport(activeItem.asset!)
                          }
                          className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer whitespace-nowrap"
                          title={`Open Breakdown & Callout Audit for ${activeItem.asset.assetCode}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span className="font-mono">{activeItem.asset.assetCode}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onOpenUpdateCallout
                            ? onOpenUpdateCallout(activeItem.callout!)
                            : onOpenCalloutDetail(activeItem.callout!)
                        }
                        className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Update Notes</span>
                      </button>
                    </>
                  )}

                  {activeItem.kind === 'callout' && activeItem.reactiveJob && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleQuickCloseReactiveJob(activeItem.reactiveJob!)}
                        className="h-10 inline-flex items-center gap-2 px-5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Resolved &amp; Close</span>
                      </button>
                      {(activeItem.reactiveJob.status === 'reported' || activeItem.reactiveJob.isPaused) && (
                        <button
                          type="button"
                          onClick={() => void handleQuickStartReactiveJob(activeItem.reactiveJob!)}
                          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-lg text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Mark In Progress</span>
                        </button>
                      )}
                      {activeItem.asset && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAssetBreakdownAudit
                              ? onOpenAssetBreakdownAudit(activeItem.asset!, {
                                  reactiveJobId: activeItem.reactiveJob?.id ?? null,
                                })
                              : onOpenAssetPassport(activeItem.asset!)
                          }
                          className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer whitespace-nowrap"
                          title={`Open Breakdown & Callout Audit for ${activeItem.asset.assetCode}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span className="font-mono">{activeItem.asset.assetCode}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigateView('reactive')}
                        className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>All Reactive &amp; Callouts</span>
                      </button>
                    </>
                  )}

                  {activeItem.kind === 'my-job' && activeItem.personalJob && (
                    <>
                      {activeItem.personalJob.stage === 'aware' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAdvancePersonalJob(activeItem.personalJob!, 'ongoing')
                          }
                          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-lg text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Start Job</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleAdvancePersonalJob(activeItem.personalJob!, 'completed')
                        }
                        className="h-10 inline-flex items-center gap-2 px-5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>Mark Completed</span>
                      </button>
                      {onOpenEditPersonalJob && (
                        <button
                          type="button"
                          onClick={() => onOpenEditPersonalJob(activeItem.personalJob!)}
                          className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>Edit Details</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Direct Link to Asset Breakdown & Callout Audit (or full queue fallback) */}
                <button
                  type="button"
                  onClick={() => {
                    if (activeItem.asset && onOpenAssetBreakdownAudit) {
                      onOpenAssetBreakdownAudit(activeItem.asset, {
                        calloutId: activeItem.callout?.id ?? null,
                        reactiveJobId: activeItem.reactiveJob?.id ?? null,
                      });
                      return;
                    }
                    if (activeItem.kind === 'callout' && activeItem.callout) {
                      onOpenCalloutDetail(activeItem.callout);
                      return;
                    }
                    onNavigateView(
                      activeItem.kind === 'ppm'
                        ? 'ppm-schedule'
                        : activeItem.kind === 'callout'
                        ? 'reactive'
                        : 'my-jobs'
                    );
                  }}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>
                    {activeItem.asset && onOpenAssetBreakdownAudit
                      ? 'Open Asset Breakdown'
                      : activeItem.kind === 'callout' && activeItem.callout
                      ? 'Open Breakdown Slip'
                      : activeItem.kind === 'ppm'
                      ? 'Open PPM Schedule'
                      : activeItem.kind === 'callout'
                      ? 'Open Reactive & Callouts'
                      : 'All My Jobs'}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
