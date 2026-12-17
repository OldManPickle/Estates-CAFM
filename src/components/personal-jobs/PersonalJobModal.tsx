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
} from 'lucide-react';
import {
  AssetItem,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
} from '../../types';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { isUnassignedBuilding } from '../../utils/assetSystems';
import { JobStatusStepper } from '../shared/JobStatusStepper';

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
  }) => void;
  jobToEdit?: PersonalJob | null;
  defaultStage?: PersonalJobStage;
  assets: AssetItem[];
  buildings: string[];
  currentUserDisplayName: string;
}

const STAGES: { value: PersonalJobStage; label: string }[] = [
  { value: 'aware', label: 'Aware' },
  { value: 'started', label: 'Started' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

const PRIORITIES: PersonalJobPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export const PersonalJobModal: React.FC<PersonalJobModalProps> = ({
  isOpen,
  onClose,
  onSave,
  jobToEdit,
  defaultStage = 'aware',
  assets,
  buildings,
  currentUserDisplayName,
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
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    } else {
      setTitle('');
      setStage(defaultStage);
      setPriority('Medium');
      setDueDate('');
      setNotes('');
      setLinkedBuilding('');
      setLinkedAssetId('');
      setLinkedAssetCode('');
    }
  }, [isOpen, jobToEdit, defaultStage]);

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
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn overscroll-contain"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {jobToEdit ? 'Edit Personal Job' : 'New Personal Job'}
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Lock className="w-3 h-3" />
                <span>Private to {currentUserDisplayName}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tracked only in your personal workspace and excluded from the shared Change Log.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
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

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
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
              autoFocus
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
              {jobToEdit ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{jobToEdit ? 'Save Changes' : 'Add Personal Job'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
