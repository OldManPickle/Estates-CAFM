import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Save,
  Plus,
  Lock,
  Search,
  Building2,
  Link2,
  Calendar,
  AlertCircle,
  Check,
  UserPlus,
  UserCheck,
  Network,
  PhoneCall,
  Receipt,
} from 'lucide-react';
import {
  AssetItem,
  ManagedTeamMember,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
} from '../../types';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { isUnassignedBuilding } from '../../utils/assetSystems';
import { formatCompanyMemberRoleLabel, normalizeCompanyMemberRole } from '../../utils/userAuth';
import { sanitizeDocId } from '../../utils/storage';
import { JobStatusStepper } from '../shared/JobStatusStepper';
import { ConnectedRecordsPanel } from '../shared/ConnectedRecordsPanel';
import type {
  RelationalDataset,
  RelationalEntityType,
} from '../../utils/relationalGraph';

interface PersonalJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (jobData: {
    id?: string;
    title: string;
    stage: PersonalJobStage;
    priority: PersonalJobPriority;
    dueDate?: string;
    notes?: string;
    linkedAssetId?: string;
    linkedAssetCode?: string;
    linkedBuilding?: string;
    assigneeMemberId?: string;
  }) => void;
  jobToEdit?: PersonalJob | null;
  defaultStage?: PersonalJobStage;
  assets: AssetItem[];
  buildings: string[];
  currentUserDisplayName: string;
  canAssignToOthers?: boolean;
  teamMembers?: ManagedTeamMember[];
  currentUserUid?: string | null;
  currentMemberId?: string | null;
  defaultAssignToOthers?: boolean;
  defaultAssigneeMemberId?: string | null;
  orgId?: string;
  relationalDataset?: RelationalDataset;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenConnectionMap?: (type: RelationalEntityType, id: string, label: string) => void;
  onEscalateToCallout?: (job: PersonalJob) => void;
  onRaisePurchaseOrder?: (job: PersonalJob) => void;
}

const STAGES: { value: PersonalJobStage; label: string }[] = [
  { value: 'aware', label: 'Aware' },
  { value: 'started', label: 'Started' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

const PRIORITIES: PersonalJobPriority[] = ['Low', 'Medium', 'High', 'Urgent'];
const PICK_ASSIGNEE_SENTINEL = '__PICK_ASSIGNEE__';

export const PersonalJobModal: React.FC<PersonalJobModalProps> = ({
  isOpen,
  onClose,
  onSave,
  jobToEdit,
  defaultStage = 'aware',
  assets,
  buildings,
  currentUserDisplayName,
  canAssignToOthers = false,
  teamMembers = [],
  currentUserUid,
  currentMemberId,
  defaultAssignToOthers = false,
  defaultAssigneeMemberId = null,
  orgId,
  relationalDataset,
  onNavigateEntity,
  onOpenConnectionMap,
  onEscalateToCallout,
  onRaisePurchaseOrder,
}) => {
  useBodyScrollLock(isOpen);

  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<PersonalJobStage>(defaultStage);
  const [priority, setPriority] = useState<PersonalJobPriority>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [linkedBuilding, setLinkedBuilding] = useState('');
  const [linkedAssetId, setLinkedAssetId] = useState('');
  const [linkedAssetCode, setLinkedAssetCode] = useState('');
  const [assigneeMemberId, setAssigneeMemberId] = useState('');
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTeamMembers = useMemo(
    () =>
      teamMembers
        .filter((m) => m.status !== 'suspended')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [teamMembers]
  );

  const normalizedCurrentMemberId = currentMemberId ? sanitizeDocId(currentMemberId) : '';
  const normalizedCurrentName = currentUserDisplayName.trim().toLowerCase();

  const isMemberSelf = (member: ManagedTeamMember): boolean => {
    if (normalizedCurrentMemberId && sanitizeDocId(member.id) === normalizedCurrentMemberId) {
      return true;
    }
    if (currentUserUid && member.authUid && member.authUid === currentUserUid) {
      return true;
    }
    if (normalizedCurrentName && member.name.trim().toLowerCase() === normalizedCurrentName) {
      return true;
    }
    return false;
  };

  const otherTeamMembers = useMemo(
    () => activeTeamMembers.filter((m) => !isMemberSelf(m)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTeamMembers, normalizedCurrentMemberId, currentUserUid, normalizedCurrentName]
  );

  const isEditingJobAssignedByMe = Boolean(
    jobToEdit &&
      jobToEdit.assignedByUid &&
      currentUserUid &&
      jobToEdit.assignedByUid === currentUserUid
  );
  const isEditingJobAssignedToMe = Boolean(
    jobToEdit && jobToEdit.assignedByName && !isEditingJobAssignedByMe
  );
  const showAssigneeField = Boolean(
    canAssignToOthers &&
      (!jobToEdit || isEditingJobAssignedByMe) &&
      (otherTeamMembers.length > 0 || isEditingJobAssignedByMe)
  );

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setAssetSearchQuery('');
    setShowAssetPicker(false);

    if (jobToEdit) {
      setTitle(jobToEdit.title || '');
      setStage(jobToEdit.stage || 'aware');
      setPriority(jobToEdit.priority || 'Medium');
      setDueDate(jobToEdit.dueDate || '');
      setNotes(jobToEdit.notes || '');
      setLinkedBuilding(jobToEdit.linkedBuilding || '');
      setLinkedAssetId(jobToEdit.linkedAssetId || '');
      setLinkedAssetCode(jobToEdit.linkedAssetCode || '');

      if (jobToEdit.assignedByUid && currentUserUid && jobToEdit.assignedByUid === currentUserUid) {
        const matched = activeTeamMembers.find(
          (m) =>
            (jobToEdit.ownerMemberId && sanitizeDocId(m.id) === sanitizeDocId(jobToEdit.ownerMemberId)) ||
            (jobToEdit.ownerUid && m.authUid === jobToEdit.ownerUid) ||
            m.name.toLowerCase().trim() === (jobToEdit.ownerName || '').toLowerCase().trim()
        );
        setAssigneeMemberId(matched ? matched.id : jobToEdit.ownerMemberId || '');
      } else {
        setAssigneeMemberId('');
      }
    } else {
      setTitle('');
      setStage(defaultStage);
      setPriority('Medium');
      setDueDate('');
      setNotes('');
      setLinkedBuilding('');
      setLinkedAssetId('');
      setLinkedAssetCode('');

      if (canAssignToOthers && defaultAssignToOthers && otherTeamMembers.length > 0) {
        const preselected = defaultAssigneeMemberId
          ? otherTeamMembers.find(
              (m) =>
                m.id === defaultAssigneeMemberId ||
                sanitizeDocId(m.id) === sanitizeDocId(defaultAssigneeMemberId)
            )
          : undefined;
        setAssigneeMemberId(preselected ? preselected.id : PICK_ASSIGNEE_SENTINEL);
      } else {
        setAssigneeMemberId('');
      }
    }
  }, [
    isOpen,
    jobToEdit,
    defaultStage,
    canAssignToOthers,
    defaultAssignToOthers,
    defaultAssigneeMemberId,
    currentUserUid,
    activeTeamMembers,
    otherTeamMembers,
  ]);

  const selectedAssigneeMember = useMemo(() => {
    if (!assigneeMemberId || assigneeMemberId === PICK_ASSIGNEE_SENTINEL) return null;
    return (
      activeTeamMembers.find(
        (m) => m.id === assigneeMemberId || sanitizeDocId(m.id) === sanitizeDocId(assigneeMemberId)
      ) || null
    );
  }, [assigneeMemberId, activeTeamMembers]);

  const isAssigningToAnotherUser = Boolean(
    canAssignToOthers &&
      selectedAssigneeMember &&
      (!isMemberSelf(selectedAssigneeMember) || isEditingJobAssignedByMe)
  );

  const availableBuildings = useMemo(() => {
    const set = new Set<string>();
    for (const b of buildings) {
      if (b && !isUnassignedBuilding(b)) set.add(b.trim());
    }
    for (const a of assets) {
      if (a.building && !isUnassignedBuilding(a.building)) set.add(a.building.trim());
    }
    if (jobToEdit?.linkedBuilding && jobToEdit.linkedBuilding !== 'All Buildings' && !isUnassignedBuilding(jobToEdit.linkedBuilding)) {
      set.add(jobToEdit.linkedBuilding.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [buildings, assets, jobToEdit?.linkedBuilding]);

  const matchingAssets = useMemo(() => {
    const q = assetSearchQuery.trim().toLowerCase();
    const physical = assets.filter((a) => !a.isVirtualParent);
    const buildingFiltered =
      linkedBuilding && linkedBuilding !== 'All Buildings' && !q
        ? physical.filter((a) => a.building === linkedBuilding)
        : physical;

    if (!q) {
      return buildingFiltered.slice(0, 12);
    }
    return physical
      .filter(
        (a) =>
          a.assetCode.toLowerCase().includes(q) ||
          a.assetDescription.toLowerCase().includes(q) ||
          a.building.toLowerCase().includes(q) ||
          (a.location && a.location.toLowerCase().includes(q))
      )
      .slice(0, 15);
  }, [assets, assetSearchQuery, linkedBuilding]);

  if (!isOpen) return null;

  const handleSelectAsset = (asset: AssetItem) => {
    setLinkedAssetId(asset.id);
    setLinkedAssetCode(asset.assetCode);
    if (!linkedBuilding && asset.building && !isUnassignedBuilding(asset.building)) {
      setLinkedBuilding(asset.building);
    }
    setShowAssetPicker(false);
    setAssetSearchQuery('');
  };

  const handleClearAssetLink = () => {
    setLinkedAssetId('');
    setLinkedAssetCode('');
    setAssetSearchQuery('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter a job title before saving.');
      return;
    }
    if (trimmedTitle.length > 200) {
      setError('Job title must be 200 characters or fewer.');
      return;
    }
    if (showAssigneeField && assigneeMemberId === PICK_ASSIGNEE_SENTINEL) {
      setError('Please select a team member to assign this job to, or choose Myself.');
      return;
    }

    onSave({
      id: jobToEdit?.id,
      title: trimmedTitle,
      stage,
      priority,
      dueDate: dueDate.trim() || undefined,
      notes: notes.trim() || undefined,
      linkedAssetId: linkedAssetId.trim() || undefined,
      linkedAssetCode: linkedAssetCode.trim() || undefined,
      linkedBuilding: linkedBuilding.trim() || undefined,
      assigneeMemberId:
        showAssigneeField && assigneeMemberId && assigneeMemberId !== PICK_ASSIGNEE_SENTINEL
          ? assigneeMemberId
          : undefined,
    });
    onClose();
  };

  const modalTitle = jobToEdit
    ? isEditingJobAssignedByMe
      ? 'Edit Assigned Job'
      : 'Edit Personal Job'
    : isAssigningToAnotherUser || assigneeMemberId === PICK_ASSIGNEE_SENTINEL
    ? 'Assign Job to Team Member'
    : 'New Personal Job';

  const submitLabel = jobToEdit
    ? 'Save Changes'
    : isAssigningToAnotherUser && selectedAssigneeMember
    ? `Assign to ${selectedAssigneeMember.name.split(' ')[0]}`
    : assigneeMemberId === PICK_ASSIGNEE_SENTINEL
    ? 'Assign Job'
    : 'Add Personal Job';

  return (
    <SlideOverDrawer
      size="xl"
      lockBodyScroll={false}
      ariaLabel={modalTitle}
      onClose={onClose}
    >
        {/* Unified Dark Drawer Header */}
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border mt-0.5 ${
                isAssigningToAnotherUser && selectedAssigneeMember
                  ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                  : 'bg-teal-600/20 border-teal-500/40 text-teal-300'
              }`}
            >
              {isAssigningToAnotherUser && selectedAssigneeMember ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                {isAssigningToAnotherUser && selectedAssigneeMember ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-300">
                    <span>FOR {selectedAssigneeMember.name.toUpperCase()}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-teal-300">
                    <span>PRIVATE TO {currentUserDisplayName.toUpperCase()}</span>
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold text-white tracking-tight leading-snug mt-0.5">
                {modalTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isAssigningToAnotherUser && selectedAssigneeMember
                  ? `Added directly into ${selectedAssigneeMember.name}'s My Jobs board and tracked in your Assigned by Me view.`
                  : 'Tracked only in your personal workspace and excluded from the shared Change Log.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 p-5 space-y-4 overflow-y-auto">
          {/* Full Labeled Horizontal Job Status Stepper */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-3 py-3">
            <JobStatusStepper
              status={stage}
              jobType="other"
              isOverdue={
                stage !== 'completed' &&
                Boolean(dueDate) &&
                new Date(dueDate).setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0)
              }
            />
          </div>

          {/* In-House Job Escalation & Cross-Module Connection Strip */}
          {jobToEdit && (onEscalateToCallout || onRaisePurchaseOrder || onOpenConnectionMap) && (
            <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#111827]">
                    Escalate &amp; Connect Across Modules
                  </div>
                  <div className="text-[11px] text-[#6B7280]">
                    Carry this job&apos;s asset &amp; site directly into a Contractor Call-Out or Purchase Order
                  </div>
                </div>
                {onOpenConnectionMap && (
                  <button
                    type="button"
                    id="personal-job-visual-map-btn"
                    onClick={() => onOpenConnectionMap('personal_job', jobToEdit.id, jobToEdit.title)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Network className="w-3.5 h-3.5" />
                    Visual Map
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onEscalateToCallout && (
                  <button
                    type="button"
                    id="personal-job-escalate-callout-btn"
                    onClick={() => {
                      onClose();
                      onEscalateToCallout(jobToEdit);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-[#6B7280]" />
                    Escalate to Contractor Call-Out
                  </button>
                )}
                {onRaisePurchaseOrder && (
                  <button
                    type="button"
                    id="personal-job-raise-po-btn"
                    onClick={() => {
                      onClose();
                      onRaisePurchaseOrder(jobToEdit);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5 text-[#6B7280]" />
                    Raise Purchase Order
                  </button>
                )}
              </div>
            </div>
          )}

          {jobToEdit && relationalDataset && (
            <ConnectedRecordsPanel
              entityType="personal_job"
              entityId={jobToEdit.id}
              dataset={relationalDataset}
              tenantId={orgId}
              onNavigate={onNavigateEntity}
              onOpenConnectionMap={onOpenConnectionMap}
            />
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Read-only attribution notice when editing a job assigned to the current user by a manager */}
          {isEditingJobAssignedToMe && jobToEdit?.assignedByName && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-xs text-blue-900 dark:text-blue-200">
              <UserCheck className="w-4 h-4 shrink-0 text-blue-700 dark:text-blue-400" />
              <span>
                Assigned to your <strong className="font-semibold">My Jobs</strong> board by{' '}
                <strong className="font-semibold">{jobToEdit.assignedByName}</strong>.
              </span>
            </div>
          )}

          {/* Manager / Admin Assignee Selector */}
          {showAssigneeField && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="personal-job-assignee"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Add To Board <span className="text-rose-600">*</span>
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEditingJobAssignedByMe ? 'Reassign within team' : 'Personal or team member'}
                </span>
              </div>
              <div className="relative">
                <UserPlus className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="personal-job-assignee"
                  value={assigneeMemberId}
                  onChange={(e) => {
                    setAssigneeMemberId(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition cursor-pointer"
                >
                  {assigneeMemberId === PICK_ASSIGNEE_SENTINEL && (
                    <option value={PICK_ASSIGNEE_SENTINEL}>Select a team member...</option>
                  )}
                  {!isEditingJobAssignedByMe && (
                    <option value="">Myself ({currentUserDisplayName} · Private)</option>
                  )}
                  {otherTeamMembers.length > 0 && (
                    <optgroup label="Team Members' My Jobs">
                      {otherTeamMembers.map((member) => {
                        const roleLabel = formatCompanyMemberRoleLabel(
                          normalizeCompanyMemberRole(member.role)
                        );
                        return (
                          <option key={member.id} value={member.id}>
                            {member.name} · {roleLabel}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {isEditingJobAssignedByMe &&
                    selectedAssigneeMember &&
                    isMemberSelf(selectedAssigneeMember) && (
                      <option value={selectedAssigneeMember.id}>
                        {selectedAssigneeMember.name} (You)
                      </option>
                    )}
                </select>
              </div>
            </div>
          )}

          {/* Job Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="personal-job-title"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Job Title <span className="text-rose-600">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {title.length}/200
              </span>
            </div>
            <input
              id="personal-job-title"
              type="text"
              required
              maxLength={200}
              autoFocus={!defaultAssignToOthers}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Follow up BMS sensor calibration in main plant room"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition"
            />
          </div>

          {/* Stage Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Workflow Stage
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700">
              {STAGES.map((s) => {
                const isActive = stage === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setStage(s.value)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs border border-slate-200/80 dark:border-slate-700'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="personal-job-priority"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Priority
              </label>
              <select
                id="personal-job-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PersonalJobPriority)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition cursor-pointer"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="personal-job-due-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Due Date <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="personal-job-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition"
                />
              </div>
            </div>
          </div>

          {/* Optional Building & CAFM Asset Link */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Link2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Building or CAFM Asset Reference</span>
                <span className="font-normal text-slate-400">(Optional)</span>
              </div>
              {(linkedAssetId || linkedBuilding) && (
                <button
                  type="button"
                  onClick={() => {
                    handleClearAssetLink();
                    setLinkedBuilding('');
                  }}
                  className="text-[11px] font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                >
                  Clear link
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="personal-job-building"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                >
                  Building
                </label>
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="personal-job-building"
                    value={linkedBuilding}
                    onChange={(e) => setLinkedBuilding(e.target.value)}
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value="">No building selected</option>
                    <option value="All Buildings">All Buildings</option>
                    {availableBuildings
                      .filter((b) => b !== 'All Buildings')
                      .map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  CAFM Asset
                </label>
                {linkedAssetId && linkedAssetCode ? (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-md text-blue-900 dark:text-blue-200">
                    <span className="font-mono font-semibold truncate">{linkedAssetCode}</span>
                    <button
                      type="button"
                      onClick={handleClearAssetLink}
                      className="text-blue-700 dark:text-blue-300 hover:text-rose-600 cursor-pointer shrink-0"
                      title="Remove linked asset"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAssetPicker((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-blue-500 rounded-md text-slate-600 dark:text-slate-300 transition cursor-pointer"
                  >
                    <span className="truncate">Search asset register...</span>
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {showAssetPicker && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={assetSearchQuery}
                    onChange={(e) => setAssetSearchQuery(e.target.value)}
                    placeholder="Filter by asset code, description, building, or location..."
                    className="w-full text-xs bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                    autoFocus
                  />
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {matchingAssets.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">
                      No matching CAFM assets found.
                    </div>
                  ) : (
                    matchingAssets.map((asset) => {
                      const isSelected = asset.id === linkedAssetId;
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => handleSelectAsset(asset)}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                                {asset.assetCode}
                              </span>
                              <span className="text-slate-700 dark:text-slate-200 truncate">
                                {asset.assetDescription}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {asset.building}
                              {asset.location ? ` · ${asset.location}` : ''}
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="personal-job-notes"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Notes <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {notes.length}/2000
              </span>
            </div>
            <textarea
              id="personal-job-notes"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add personal reminders, contact names, quote references, or next actions..."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition resize-y"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              id="personal-job-save-btn"
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              {jobToEdit ? (
                <Save className="w-3.5 h-3.5" />
              ) : isAssigningToAnotherUser || assigneeMemberId === PICK_ASSIGNEE_SENTINEL ? (
                <UserPlus className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{submitLabel}</span>
            </button>
          </div>
        </form>
    </SlideOverDrawer>
  );
};
