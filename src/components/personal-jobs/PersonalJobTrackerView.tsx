import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Lock,
  Calendar,
  Edit3,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  ClipboardList,
  X,
  AlertTriangle,
  Shuffle,
} from 'lucide-react';
import {
  AssetItem,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
} from '../../types';

interface PersonalJobTrackerViewProps {
  jobs: PersonalJob[];
  assets: AssetItem[];
  currentUserDisplayName: string;
  onOpenNewJob: (stage?: PersonalJobStage) => void;
  onOpenEditJob: (job: PersonalJob) => void;
  onMoveJobStage: (jobId: string, nextStage: PersonalJobStage) => void;
  onDeleteJob: (jobId: string) => void;
  onOpenLinkedAsset: (assetId: string) => void;
  onAddExampleJobs?: () => void;
}

interface StageConfig {
  id: PersonalJobStage;
  label: string;
  subtitle: string;
  dotClass: string;
  headerTintClass: string;
}

const STAGES: StageConfig[] = [
  {
    id: 'aware',
    label: 'Aware',
    subtitle: 'Identified items needing attention',
    dotClass: 'bg-slate-500',
    headerTintClass: 'text-slate-700 dark:text-slate-200',
  },
  {
    id: 'started',
    label: 'Started',
    subtitle: 'Scoped and initiated',
    dotClass: 'bg-blue-600',
    headerTintClass: 'text-blue-800 dark:text-blue-300',
  },
  {
    id: 'ongoing',
    label: 'Ongoing',
    subtitle: 'In progress or awaiting parts',
    dotClass: 'bg-amber-600',
    headerTintClass: 'text-amber-800 dark:text-amber-300',
  },
  {
    id: 'completed',
    label: 'Completed',
    subtitle: 'Finished for personal reference',
    dotClass: 'bg-emerald-600',
    headerTintClass: 'text-emerald-800 dark:text-emerald-300',
  },
];

const STAGE_ORDER: PersonalJobStage[] = ['aware', 'started', 'ongoing', 'completed'];

const PRIORITY_TEXT_CLASS: Record<PersonalJobPriority, string> = {
  Urgent: 'text-rose-700 dark:text-rose-400 font-semibold',
  High: 'text-amber-700 dark:text-amber-400 font-semibold',
  Medium: 'text-blue-700 dark:text-blue-400 font-medium',
  Low: 'text-slate-500 dark:text-slate-400 font-medium',
};

function formatDueDateLabel(dueDate?: string, isCompleted?: boolean): {
  label: string;
  isOverdue: boolean;
  isDueSoon: boolean;
} | null {
  if (!dueDate) return null;
  const parsed = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { label: dueDate, isOverdue: false, isDueSoon: false };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  const formatted = parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });

  if (isCompleted) {
    return { label: `Due ${formatted}`, isOverdue: false, isDueSoon: false };
  }
  if (diffDays < 0) {
    return {
      label: `Overdue (${formatted})`,
      isOverdue: true,
      isDueSoon: false,
    };
  }
  if (diffDays === 0) {
    return { label: 'Due Today', isOverdue: false, isDueSoon: true };
  }
  if (diffDays <= 3) {
    return { label: `Due ${formatted}`, isOverdue: false, isDueSoon: true };
  }
  return { label: `Due ${formatted}`, isOverdue: false, isDueSoon: false };
}

export const PersonalJobTrackerView: React.FC<PersonalJobTrackerViewProps> = ({
  jobs,
  assets,
  currentUserDisplayName,
  onOpenNewJob,
  onOpenEditJob,
  onMoveJobStage,
  onDeleteJob,
  onOpenLinkedAsset,
  onAddExampleJobs,
}) => {
  const [stageFilter, setStageFilter] = useState<'all' | PersonalJobStage>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | PersonalJobPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draggedJobId, setDraggedJobId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<PersonalJobStage | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const assetMap = useMemo(() => {
    const map = new Map<string, AssetItem>();
    for (const a of assets) {
      map.set(a.id, a);
    }
    return map;
  }, [assets]);

  const stageCounts = useMemo(() => {
    const counts: Record<PersonalJobStage, number> = {
      aware: 0,
      started: 0,
      ongoing: 0,
      completed: 0,
    };
    for (const job of jobs) {
      if (counts[job.stage] !== undefined) {
        counts[job.stage] += 1;
      }
    }
    return counts;
  }, [jobs]);

  const openJobsCount = stageCounts.aware + stageCounts.started + stageCounts.ongoing;

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (priorityFilter !== 'all' && job.priority !== priorityFilter) return false;
      if (stageFilter !== 'all' && job.stage !== stageFilter) return false;
      if (q) {
        const hay = [
          job.title,
          job.notes || '',
          job.linkedAssetCode || '',
          job.linkedBuilding || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [jobs, priorityFilter, stageFilter, searchQuery]);

  const visibleStages = useMemo(() => {
    if (stageFilter === 'all') return STAGES;
    return STAGES.filter((s) => s.id === stageFilter);
  }, [stageFilter]);

  const jobsByStage = useMemo(() => {
    const grouped: Record<PersonalJobStage, PersonalJob[]> = {
      aware: [],
      started: [],
      ongoing: [],
      completed: [],
    };
    for (const job of filteredJobs) {
      if (grouped[job.stage]) {
        grouped[job.stage].push(job);
      }
    }
    return grouped;
  }, [filteredJobs]);

  const handleDragStart = (e: React.DragEvent, jobId: string) => {
    setDraggedJobId(jobId);
    e.dataTransfer.setData('text/plain', jobId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedJobId(null);
    setDragOverStage(null);
  };

  const handleDragOverColumn = (e: React.DragEvent, stageId: PersonalJobStage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStage !== stageId) {
      setDragOverStage(stageId);
    }
  };

  const handleDropOnColumn = (e: React.DragEvent, targetStage: PersonalJobStage) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggedJobId;
    setDraggedJobId(null);
    setDragOverStage(null);
    if (!droppedId) return;
    const job = jobs.find((j) => j.id === droppedId);
    if (job && job.stage !== targetStage) {
      onMoveJobStage(job.id, targetStage);
    }
  };

  const renderJobCard = (job: PersonalJob) => {
    const currentIndex = STAGE_ORDER.indexOf(job.stage);
    const prevStage = currentIndex > 0 ? STAGE_ORDER[currentIndex - 1] : null;
    const nextStage = currentIndex < STAGE_ORDER.length - 1 ? STAGE_ORDER[currentIndex + 1] : null;
    const dueInfo = formatDueDateLabel(job.dueDate, job.stage === 'completed');
    const linkedAsset = job.linkedAssetId ? assetMap.get(job.linkedAssetId) : undefined;
    const isConfirmingDelete = confirmDeleteId === job.id;

    return (
      <article
        key={job.id}
        draggable={!isConfirmingDelete}
        onDragStart={(e) => handleDragStart(e, job.id)}
        onDragEnd={handleDragEnd}
        className={`group bg-white dark:bg-slate-900 border rounded-lg p-3.5 transition-colors ${
          draggedJobId === job.id
            ? 'opacity-50 border-blue-400 dark:border-blue-600'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        {/* Top Row: Title + Quick Actions */}
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
            {job.title}
          </h3>
          <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onOpenEditJob(job)}
              className="p-1 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer"
              title="Edit personal job"
              aria-label={`Edit ${job.title}`}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(isConfirmingDelete ? null : job.id)}
              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition cursor-pointer"
              title="Delete personal job"
              aria-label={`Delete ${job.title}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Unboxed Inline Metadata Row */}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className={PRIORITY_TEXT_CLASS[job.priority]}>{job.priority}</span>

          {dueInfo && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                  dueInfo.isOverdue
                    ? 'text-rose-700 dark:text-rose-400 font-semibold'
                    : dueInfo.isDueSoon
                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {dueInfo.isOverdue ? (
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                ) : (
                  <Calendar className="w-3 h-3 shrink-0" />
                )}
                <span>{dueInfo.label}</span>
              </span>
            </>
          )}

          {job.linkedBuilding && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[150px] text-slate-600 dark:text-slate-300">
                {job.linkedBuilding}
              </span>
            </>
          )}
        </div>

        {/* Optional Linked Asset Link */}
        {job.linkedAssetCode && (
          <div className="mt-2">
            {linkedAsset ? (
              <button
                type="button"
                onClick={() => onOpenLinkedAsset(linkedAsset.id)}
                className="inline-flex items-center gap-1 text-xs font-mono font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                title={`Open Asset Passport for ${linkedAsset.assetCode}`}
              >
                <span>{job.linkedAssetCode}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </button>
            ) : (
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {job.linkedAssetCode}
              </span>
            )}
          </div>
        )}

        {/* Notes Preview */}
        {job.notes && (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3 whitespace-pre-line">
            {job.notes}
          </p>
        )}

        {/* Inline Delete Confirmation */}
        {isConfirmingDelete ? (
          <div className="mt-3 pt-2.5 border-t border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
              Delete this job?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  onDeleteJob(job.id);
                }}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded cursor-pointer whitespace-nowrap"
              >
                Delete
              </button>
            </div>
          </div>
        ) : (
          /* Stage Controls Row */
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {prevStage && (
                <button
                  type="button"
                  onClick={() => onMoveJobStage(job.id, prevStage)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer whitespace-nowrap shrink-0"
                  title={`Move back to ${STAGES.find((s) => s.id === prevStage)?.label}`}
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>{STAGES.find((s) => s.id === prevStage)?.label}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {nextStage ? (
                <button
                  type="button"
                  onClick={() => onMoveJobStage(job.id, nextStage)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded transition cursor-pointer whitespace-nowrap shrink-0"
                  title={`Advance to ${STAGES.find((s) => s.id === nextStage)?.label}`}
                >
                  <span>{STAGES.find((s) => s.id === nextStage)?.label}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Done</span>
                </span>
              )}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <section className="space-y-4">
      {/* Header & Controls Surface */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Personal Job Tracker
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Private to {currentUserDisplayName}</span>
                <span>·</span>
                <span className="font-mono tabular-nums">{openJobsCount} open</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Organize your individual tasks across Aware, Started, Ongoing, and Completed. Invisible to other staff and excluded from the shared Change Log.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {onAddExampleJobs && (
              <button
                id="add-example-personal-jobs-btn"
                type="button"
                onClick={onAddExampleJobs}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0"
                title="Add 4 random Estates example jobs (1 per stage)"
              >
                <Shuffle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Add Examples</span>
              </button>
            )}
            <button
              id="new-personal-job-btn"
              type="button"
              onClick={() => onOpenNewJob(stageFilter === 'all' ? 'aware' : stageFilter)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.25]" />
              <span>New Personal Job</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Stage Filter Tabs */}
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Filter jobs by stage"
          >
            <button
              type="button"
              role="tab"
              aria-selected={stageFilter === 'all'}
              onClick={() => setStageFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                stageFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              All Stages <span className="font-mono tabular-nums ml-1 text-[11px] opacity-75">{jobs.length}</span>
            </button>
            {STAGES.map((stage) => {
              const isSelected = stageFilter === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setStageFilter(stage.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${stage.dotClass}`} />
                  <span>{stage.label}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-75">
                    {stageCounts[stage.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Priority Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, notes, asset..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | PersonalJobPriority)}
              aria-label="Filter by priority"
              className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              <option value="all">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* First-Time Empty State */}
      {jobs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <div className="mx-auto w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 mb-3">
            <ClipboardList className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Your Personal Job Tracker is empty
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
            Capture day-to-day Estates follow-ups, inspections, and personal reminders across Aware, Started, Ongoing, and Completed. Only you can view or manage items here.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenNewJob('aware')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Job</span>
            </button>
            {onAddExampleJobs && (
              <button
                type="button"
                onClick={onAddExampleJobs}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Add Example Jobs</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* 4-Column Kanban Board (or Focused Stage Grid when filtered to a single stage) */
        <div
          className={
            stageFilter === 'all'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start'
              : 'grid grid-cols-1 gap-4'
          }
        >
          {visibleStages.map((stage) => {
            const columnJobs = jobsByStage[stage.id];
            const isDropTarget = dragOverStage === stage.id;

            return (
              <div
                key={stage.id}
                onDragOver={(e) => handleDragOverColumn(e, stage.id)}
                onDragLeave={() => {
                  if (dragOverStage === stage.id) setDragOverStage(null);
                }}
                onDrop={(e) => handleDropOnColumn(e, stage.id)}
                className={`bg-slate-100/70 dark:bg-slate-900/50 border rounded-xl p-3 min-h-[260px] flex flex-col transition-colors ${
                  isDropTarget
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${stage.dotClass}`} />
                      <h3 className={`text-xs font-bold uppercase tracking-wider ${stage.headerTintClass}`}>
                        {stage.label}
                      </h3>
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {columnJobs.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {stage.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenNewJob(stage.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded-md transition cursor-pointer whitespace-nowrap shrink-0"
                    title={`Add job to ${stage.label}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {/* Cards Stack */}
                {columnJobs.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-8 px-3 text-center border border-dashed border-slate-300/80 dark:border-slate-800 rounded-lg">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {searchQuery || priorityFilter !== 'all'
                        ? `No matching jobs in ${stage.label}`
                        : `No jobs in ${stage.label}`}
                    </p>
                    {!searchQuery && priorityFilter === 'all' && (
                      <button
                        type="button"
                        onClick={() => onOpenNewJob(stage.id)}
                        className="mt-2 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        + Add to {stage.label}
                      </button>
                    )}
                  </div>
                ) : (
                  <div
                    className={
                      stageFilter === 'all'
                        ? 'space-y-2.5'
                        : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'
                    }
                  >
                    {columnJobs.map(renderJobCard)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
