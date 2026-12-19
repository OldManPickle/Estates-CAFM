import React, { useState, useMemo } from 'react';
import { X, AlertTriangle, Wrench, Plus, Loader2, UserCheck } from 'lucide-react';
import { AssetItem, CompanyMemberRole, ManagedTeamMember } from '../../types';
import { PublicFaultCategory } from '../../types/tenantPortal';
import {
  CreateReactiveJobInput,
  EngineerActor,
  REACTIVE_URGENCY_OPTIONS,
  ReactiveJobUrgency,
} from '../../types/reactiveJob';
import { PUBLIC_FAULT_CATEGORIES } from '../../services/tenantPortalService';
import { formatCompanyMemberRoleLabel, normalizeCompanyMemberRole } from '../../utils/userAuth';

const SELF_ASSIGN_VALUE = '__self__';

const ROLE_SORT_ORDER: Record<CompanyMemberRole, number> = {
  engineer: 0,
  manager: 1,
  company_admin: 2,
  standard: 3,
};

interface NewReactiveJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  tenantSlug: string;
  sites: string[];
  assets: AssetItem[];
  teamMembers: ManagedTeamMember[];
  currentActor: EngineerActor;
  canAssignOthers: boolean;
  createdByName: string;
  onCreateJob: (input: CreateReactiveJobInput) => Promise<void>;
}

export const NewReactiveJobModal: React.FC<NewReactiveJobModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  tenantSlug,
  sites,
  assets,
  teamMembers,
  currentActor,
  canAssignOthers,
  createdByName,
  onCreateJob,
}) => {
  const [site, setSite] = useState<string>(sites[0] || '');
  const [location, setLocation] = useState<string>('');
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const [assetSearch, setAssetSearch] = useState<string>('');
  const [category, setCategory] = useState<PublicFaultCategory>('HVAC');
  const [urgency, setUrgency] = useState<ReactiveJobUrgency>('Urgent');
  const [description, setDescription] = useState<string>('');
  const [reporterName, setReporterName] = useState<string>('');
  const [assignedMemberId, setAssignedMemberId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeMembers = useMemo(
    () =>
      teamMembers
        .filter((m) => m.status !== 'suspended')
        .sort((a, b) => {
          const roleDiff =
            ROLE_SORT_ORDER[normalizeCompanyMemberRole(a.role)] -
            ROLE_SORT_ORDER[normalizeCompanyMemberRole(b.role)];
          if (roleDiff !== 0) return roleDiff;
          return a.name.localeCompare(b.name, 'en-GB', { sensitivity: 'base' });
        }),
    [teamMembers]
  );

  const selfMember = useMemo(
    () =>
      activeMembers.find(
        (m) =>
          (currentActor.id && m.id === currentActor.id) ||
          (currentActor.username &&
            m.username.toLowerCase() === currentActor.username.toLowerCase()) ||
          m.name.toLowerCase() === currentActor.name.toLowerCase()
      ) || null,
    [activeMembers, currentActor]
  );

  const selfOptionValue = selfMember ? selfMember.id : SELF_ASSIGN_VALUE;
  const isAssignedToSelf = assignedMemberId === selfOptionValue;

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    if (!q) return assets.slice(0, 40);
    return assets
      .filter(
        (a) =>
          a.assetCode.toLowerCase().includes(q) ||
          a.assetDescription.toLowerCase().includes(q) ||
          a.building.toLowerCase().includes(q) ||
          a.location.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [assets, assetSearch]);

  if (!isOpen) return null;

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || null;

  const handleSelectAsset = (assetId: string) => {
    setSelectedAssetId(assetId);
    const found = assets.find((a) => a.id === assetId);
    if (found) {
      if (found.building) setSite(found.building);
      if (found.location) setLocation(found.location);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalSite = (site || selectedAsset?.building || '').trim();
    const finalLocation = (location || selectedAsset?.location || '').trim();
    const finalDesc = description.trim();

    if (!finalSite) {
      setError('Please enter or select a building / site.');
      return;
    }
    if (!finalLocation) {
      setError('Please enter the room, plant room, or area.');
      return;
    }
    if (finalDesc.length < 3) {
      setError('Please describe the breakdown issue.');
      return;
    }

    let assignedEngineer: { id?: string; username?: string; name: string } | undefined;
    if (assignedMemberId === SELF_ASSIGN_VALUE) {
      assignedEngineer = {
        id: currentActor.id,
        username: currentActor.username,
        name: currentActor.name,
      };
    } else if (assignedMemberId) {
      const assignedMember = activeMembers.find((m) => m.id === assignedMemberId);
      if (assignedMember && (canAssignOthers || assignedMember.id === selfMember?.id)) {
        assignedEngineer = {
          id: assignedMember.id,
          username: assignedMember.username,
          name: assignedMember.name,
        };
      }
    }

    setIsSubmitting(true);
    try {
      await onCreateJob({
        tenantId,
        tenantSlug,
        source: 'manual',
        site: finalSite,
        location: finalLocation,
        assetId: selectedAsset?.id,
        assetCode: selectedAsset?.assetCode,
        assetDescription: selectedAsset?.assetDescription,
        category,
        urgency,
        description: finalDesc,
        reporterName: reporterName.trim() || createdByName,
        assignedEngineer,
        createdBy: createdByName,
      });

      setLocation('');
      setSelectedAssetId('');
      setAssetSearch('');
      setDescription('');
      setReporterName('');
      setAssignedMemberId('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log breakdown job.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex justify-end animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-reactive-job-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-xl h-full flex flex-col overflow-hidden animate-drawer-slide-in"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="new-reactive-job-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Log Reactive Breakdown Job
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adds directly to the Reported queue for engineer self-claim or dispatch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Site & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Building / Site <span className="text-rose-600">*</span>
              </label>
              {sites.length > 0 ? (
                <select
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  required
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select building...</option>
                  {sites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  {site && !sites.includes(site) && <option value={site}>{site}</option>}
                </select>
              ) : (
                <input
                  type="text"
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  placeholder="e.g., Main Building"
                  required
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Room / Plant Area <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Basement Boiler Room, Level 2 Kitchen"
                required
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Optional Asset Link */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Link to Equipment Asset (optional)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Search asset code or description..."
                className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <select
                value={selectedAssetId}
                onChange={(e) => handleSelectAsset(e.target.value)}
                className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">No specific asset linked</option>
                {filteredAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetCode} — {a.assetDescription.slice(0, 42)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category & Urgency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Trade / Discipline
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PublicFaultCategory)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {PUBLIC_FAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Urgency / Priority
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {REACTIVE_URGENCY_OPTIONS.map((opt) => {
                  const isActive = urgency === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setUrgency(opt.value)}
                      className={`h-10 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                        isActive
                          ? opt.value === 'Emergency'
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : opt.value === 'Urgent'
                            ? 'bg-amber-600 border-amber-600 text-white'
                            : 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Breakdown Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the fault, fault code, or operational impact..."
              required
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Reporter & Optional Immediate Assignment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Reported By
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder={createdByName}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {canAssignOthers ? 'Assign To (Self or Company User)' : 'Assign Job'}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setAssignedMemberId(isAssignedToSelf ? '' : selfOptionValue)
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                    isAssignedToSelf
                      ? 'bg-teal-600 border-teal-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50'
                  }`}
                >
                  <UserCheck className="w-3 h-3" />
                  <span>{isAssignedToSelf ? 'Assigned to Me' : 'Assign to Me'}</span>
                </button>
              </div>
              <select
                value={assignedMemberId}
                onChange={(e) => setAssignedMemberId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">Unassigned (Open Queue)</option>
                {!selfMember && (
                  <option value={SELF_ASSIGN_VALUE}>
                    {currentActor.name} (Me)
                  </option>
                )}
                {canAssignOthers ? (
                  activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {selfMember?.id === m.id ? ' (Me)' : ''} —{' '}
                      {formatCompanyMemberRoleLabel(m.role)}
                      {m.jobTitle ? ` · ${m.jobTitle}` : ''}
                    </option>
                  ))
                ) : selfMember ? (
                  <option value={selfMember.id}>
                    {selfMember.name} (Me — {formatCompanyMemberRoleLabel(selfMember.role)})
                  </option>
                ) : null}
              </select>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Logging...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Breakdown Job</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
