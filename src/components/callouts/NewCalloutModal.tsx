import React, { useMemo, useState } from 'react';
import {
  X,
  PhoneCall,
  Wrench,
  Building2,
  MapPin,
  Calendar,
  AlertTriangle,
  Search,
  User,
  Users,
  UserCheck,
  Loader2,
  Plus,
} from 'lucide-react';
import {
  AssetItem,
  ContractorSupplier,
  CalloutRecord,
  CalloutPriority,
  CalloutAssignmentType,
  CompanyMemberRole,
  ManagedTeamMember,
} from '../../types';
import { PublicFaultCategory } from '../../types/tenantPortal';
import {
  CreateReactiveJobInput,
  EngineerActor,
  REACTIVE_URGENCY_OPTIONS,
} from '../../types/reactiveJob';
import { PUBLIC_FAULT_CATEGORIES } from '../../services/tenantPortalService';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  generateNextCalloutReference,
  IN_HOUSE_CONTRACTOR_ID,
  IN_HOUSE_CONTRACTOR_NAME,
  isInHouseAssigneeText,
} from '../../utils/calloutStorage';
import { findMatchingContractor } from '../../utils/storage';
import { getActiveCompanyId } from '../../utils/companyContext';
import { formatCompanyMemberRoleLabel, normalizeCompanyMemberRole } from '../../utils/userAuth';

const SELF_ASSIGN_VALUE = '__self__';

const ROLE_SORT_ORDER: Record<CompanyMemberRole, number> = {
  engineer: 0,
  manager: 1,
  company_admin: 2,
  standard: 3,
};

function inferFaultCategoryFromSystem(system?: string): PublicFaultCategory {
  const s = (system || '').toLowerCase();
  if (/(hvac|heat|boiler|chill|air con|vent|ahu|bms|mech)/.test(s)) return 'HVAC';
  if (/(plumb|water|drain|pipe|pump|legionella|sanit|tmv)/.test(s)) return 'Plumbing';
  if (/(elec|power|light|switch|ups|generator|lv|hv|cctv|access|lift)/.test(s)) return 'Electrical';
  if (/(fire|alarm|sprinkler|safety|extinguisher|smoke|emergency)/.test(s)) return 'Fire/Safety';
  if (/(fabric|door|window|roof|build|glaz|joiner|carpentr|floor)/.test(s)) return 'Fabric';
  return 'Other';
}

import type { ComplianceDocument } from '../../types';
import { evaluateContractorDispatchGate } from '../../utils/contractorComplianceGate';

interface NewCalloutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (callout: CalloutRecord) => void;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  existingCallouts: CalloutRecord[];
  teamMembers?: ManagedTeamMember[];
  complianceDocuments?: ComplianceDocument[];
  enforceComplianceGate?: boolean;
  isAdmin?: boolean;
  currentUser?: string | null;
  preselectedAssetId?: string;
  /** Optional explicit default between In-House Engineer and External Contractor */
  defaultAssignmentType?: CalloutAssignmentType;
  /** Optional pre-populated fields (e.g. when escalating an in-house job to an external contractor) */
  initialDescription?: string;
  initialSite?: string;
  initialLocation?: string;
  initialPriority?: CalloutPriority;
  sites?: string[];
  tenantId?: string;
  tenantSlug?: string;
  currentActor?: EngineerActor;
  canAssignOthers?: boolean;
  /** When provided, In-House jobs create a live ReactiveBreakdownJob (with timer & Engineer Mobile sync) */
  onCreateReactiveJob?: (input: CreateReactiveJobInput) => Promise<void>;
}

export const NewCalloutModal: React.FC<NewCalloutModalProps> = ({
  isOpen,
  onClose,
  onSave,
  contractors,
  assets,
  existingCallouts,
  teamMembers = [],
  complianceDocuments = [],
  enforceComplianceGate = true,
  isAdmin = false,
  currentUser,
  preselectedAssetId,
  defaultAssignmentType,
  initialDescription = '',
  initialSite = '',
  initialLocation = '',
  initialPriority = 'Urgent',
  sites = [],
  tenantId,
  tenantSlug = 'estates-portal',
  currentActor,
  canAssignOthers = true,
  onCreateReactiveJob,
}) => {
  const initialRef = useMemo(
    () => generateNextCalloutReference(existingCallouts),
    [existingCallouts]
  );

  const initialAsset = useMemo(
    () => (preselectedAssetId ? assets.find((a) => a.id === preselectedAssetId) : undefined),
    [assets, preselectedAssetId]
  );

  const initialMatchedContractor = useMemo(
    () =>
      initialAsset?.assignedTo && !isInHouseAssigneeText(initialAsset.assignedTo)
        ? findMatchingContractor(initialAsset.assignedTo, contractors)
        : undefined,
    [initialAsset, contractors]
  );

  const resolvedDefaultAssignment: CalloutAssignmentType = useMemo(() => {
    if (defaultAssignmentType) return defaultAssignmentType;
    if (initialAsset?.assignedTo) {
      return isInHouseAssigneeText(initialAsset.assignedTo) ? 'in_house' : 'contractor';
    }
    return contractors.length === 0 ? 'in_house' : 'in_house';
  }, [defaultAssignmentType, initialAsset, contractors.length]);

  const availableSites = useMemo(() => {
    const set = new Set<string>();
    for (const s of sites) {
      if (s && s.trim() && s.trim().toLowerCase() !== 'unassigned') set.add(s.trim());
    }
    for (const a of assets) {
      if (a.building && a.building.trim() && a.building.trim().toLowerCase() !== 'unassigned') {
        set.add(a.building.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sites, assets]);

  // Assignment mode: In-House Engineer vs External Contractor
  const [assignmentType, setAssignmentType] = useState<CalloutAssignmentType>(
    resolvedDefaultAssignment
  );

  // Timing & Priority
  const [calloutDateTime, setCalloutDateTime] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [priority, setPriority] = useState<CalloutPriority>(initialPriority);

  // Asset & Site/Location
  const [selectedAssetId, setSelectedAssetId] = useState<string>(preselectedAssetId || '');
  const [assetSearch, setAssetSearch] = useState<string>('');
  const [isAssetDropdownOpen, setIsAssetDropdownOpen] = useState<boolean>(false);
  const [site, setSite] = useState<string>(
    initialAsset?.building || initialSite || availableSites[0] || ''
  );
  const [location, setLocation] = useState<string>(
    initialAsset?.location || initialLocation || ''
  );

  // External Contractor selection
  const [selectedContractorId, setSelectedContractorId] = useState<string>(
    initialMatchedContractor?.id || ''
  );

  // In-House Engineer selection
  const [selectedEngineerId, setSelectedEngineerId] = useState<string>('');
  const [category, setCategory] = useState<PublicFaultCategory>(
    inferFaultCategoryFromSystem(initialAsset?.assetSystem)
  );

  // Fault Details & Reporter
  const [defectDescription, setDefectDescription] = useState<string>(initialDescription);
  const [loggedBy, setLoggedBy] = useState<string>(
    currentActor?.name || currentUser || 'Estates Staff'
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const activeTeamMembers = useMemo(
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

  const selfMember = useMemo(() => {
    if (!currentActor) return null;
    return (
      activeTeamMembers.find(
        (m) =>
          (currentActor.id && m.id === currentActor.id) ||
          (currentActor.username &&
            m.username.toLowerCase() === currentActor.username.toLowerCase()) ||
          m.name.toLowerCase() === currentActor.name.toLowerCase()
      ) || null
    );
  }, [activeTeamMembers, currentActor]);

  const selfOptionValue = selfMember ? selfMember.id : SELF_ASSIGN_VALUE;
  const isAssignedToSelf = Boolean(selectedEngineerId && selectedEngineerId === selfOptionValue);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId),
    [assets, selectedAssetId]
  );
  const selectedContractor = useMemo(
    () => contractors.find((c) => c.id === selectedContractorId),
    [contractors, selectedContractorId]
  );
  const [complianceOverrideChecked, setComplianceOverrideChecked] = useState(false);
  const [complianceOverrideReason, setComplianceOverrideReason] = useState('');
  const contractorGate = useMemo(
    () =>
      assignmentType === 'contractor'
        ? evaluateContractorDispatchGate(selectedContractor, complianceDocuments, {
            enforceGate: enforceComplianceGate,
          })
        : { blocked: false, blockReasons: [], warnings: [], requiresAdminOverride: false, insuranceDaysRemaining: null },
    [assignmentType, selectedContractor, complianceDocuments, enforceComplianceGate]
  );
  const selectedTeamMember = useMemo(
    () => activeTeamMembers.find((m) => m.id === selectedEngineerId),
    [activeTeamMembers, selectedEngineerId]
  );

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return assets
      .filter(
        (a) =>
          !a.isVirtualParent &&
          a.assetStatus !== 'Decommissioned' &&
          a.assetStatus !== 'Redundant'
      )
      .filter((a) => {
        if (!q) return true;
        return (
          a.assetCode.toLowerCase().includes(q) ||
          a.assetDescription.toLowerCase().includes(q) ||
          a.building.toLowerCase().includes(q) ||
          (a.location || '').toLowerCase().includes(q) ||
          a.assetSystem.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [assets, assetSearch]);

  if (!isOpen) return null;

  const handleSelectAsset = (asset: AssetItem) => {
    setSelectedAssetId(asset.id);
    setIsAssetDropdownOpen(false);
    setAssetSearch('');
    if (asset.building) setSite(asset.building);
    if (asset.location) setLocation(asset.location);
    if (asset.assetSystem) {
      setCategory(inferFaultCategoryFromSystem(asset.assetSystem));
    }

    if (asset.assignedTo && !isInHouseAssigneeText(asset.assignedTo)) {
      const match = findMatchingContractor(asset.assignedTo, contractors);
      if (match) {
        setSelectedContractorId(match.id);
      }
    }
  };

  const handleClearAsset = () => {
    setSelectedAssetId('');
    setAssetSearch('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const finalSite = (site || selectedAsset?.building || '').trim();
    const finalLocation = (location || selectedAsset?.location || '').trim();
    const finalDesc = defectDescription.trim();

    if (!finalSite) {
      setError('Please select or enter a building / site.');
      return;
    }

    if (!finalLocation) {
      setError('Please enter the room, plant room, or affected area.');
      return;
    }

    if (assignmentType === 'contractor' && !selectedContractor) {
      setError('Please select an external contractor, or switch to In-House Engineer.');
      return;
    }

    if (assignmentType === 'contractor' && contractorGate.blocked) {
      if (!isAdmin) {
        setError(
          `Compliance Gate Blocked: ${contractorGate.blockReasons.join(' ')} Update contractor insurance/status or ask an Admin to authorise an override.`
        );
        return;
      }
      if (!complianceOverrideChecked || complianceOverrideReason.trim().length < 5) {
        setError(
          'Compliance Gate Active: Tick the Admin Override box and enter a clear audit reason (minimum 5 characters) before dispatching.'
        );
        return;
      }
    }

    if (finalDesc.length < 3) {
      setError('Please describe the fault or breakdown details.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (assignmentType === 'in_house' && onCreateReactiveJob) {
        let assignedEngineer: { id?: string; username?: string; name: string } | undefined;
        if (selectedEngineerId === SELF_ASSIGN_VALUE && currentActor) {
          assignedEngineer = {
            id: currentActor.id,
            username: currentActor.username,
            name: currentActor.name,
          };
        } else if (selectedTeamMember) {
          if (canAssignOthers || selectedTeamMember.id === selfMember?.id) {
            assignedEngineer = {
              id: selectedTeamMember.id,
              username: selectedTeamMember.username,
              name: selectedTeamMember.name,
            };
          }
        }

        await onCreateReactiveJob({
          tenantId: tenantId || getActiveCompanyId(),
          tenantSlug,
          source: 'manual',
          site: finalSite,
          location: finalLocation,
          assetId: selectedAsset?.id,
          assetCode: selectedAsset?.assetCode,
          assetDescription: selectedAsset?.assetDescription,
          category,
          urgency: priority,
          description: finalDesc,
          reporterName: loggedBy.trim() || currentActor?.name || currentUser || 'Estates Staff',
          assignedEngineer,
          createdBy: currentActor?.name || currentUser || 'Estates Staff',
        });

        onClose();
        return;
      }

      // External Contractor Callout (or In-House fallback if onCreateReactiveJob wasn't supplied)
      const isInHouseFallback = assignmentType === 'in_house';
      const uniqueCalloutId = `CO-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
      const overrideAuditLine =
        !isInHouseFallback && contractorGate.blocked && complianceOverrideChecked
          ? `[ADMIN COMPLIANCE OVERRIDE · ${new Date().toISOString().slice(0, 10)} by ${
              currentUser || 'Admin'
            }] ${contractorGate.blockReasons.join(' ')} Reason: ${complianceOverrideReason.trim()}`
          : undefined;
      const newRecord: CalloutRecord = {
        id: uniqueCalloutId,
        referenceNumber: initialRef,
        calloutDateTime: new Date(calloutDateTime).toISOString(),
        assignmentType,
        contractorId: isInHouseFallback ? IN_HOUSE_CONTRACTOR_ID : selectedContractor!.id,
        contractorName: isInHouseFallback
          ? IN_HOUSE_CONTRACTOR_NAME
          : selectedContractor!.companyName,
        contractorPhone: isInHouseFallback
          ? 'Internal Estates Team'
          : selectedContractor!.emergencyPhone || selectedContractor!.officePhone,
        assignedEngineerId: isInHouseFallback ? selectedTeamMember?.id : undefined,
        assignedEngineerName: isInHouseFallback ? selectedTeamMember?.name : undefined,
        tradeCategory: isInHouseFallback
          ? category
          : selectedContractor!.tradeCategory,
        assetId: selectedAsset?.id || `site-loc-${Date.now()}`,
        assetCode: selectedAsset?.assetCode || 'SITE-GEN',
        assetDescription:
          selectedAsset?.assetDescription || `${finalSite} — ${finalLocation}`,
        building: finalSite,
        location: finalLocation,
        assetSystem: selectedAsset?.assetSystem || category,
        defectDescription: finalDesc,
        priority,
        contractorAttended: false,
        isResolved: false,
        status: 'active',
        ...(overrideAuditLine ? { engineerNotes: overrideAuditLine } : {}),
        loggedBy: loggedBy.trim() || currentUser || 'Estates Staff',
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser || 'Estates Staff',
        orgId: tenantId || getActiveCompanyId(),
      };

      onSave(newRecord);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log job. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SlideOverDrawer
      size="2xl"
      closeOnBackdropClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      ariaLabel="Log Reactive or Contractor Job"
      onClose={onClose}
    >
      {/* Header */}
      <header className="bg-slate-900 dark:bg-slate-950 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
              assignmentType === 'in_house'
                ? 'bg-teal-600/20 border-teal-500/40 text-teal-300'
                : 'bg-blue-600/20 border-blue-500/40 text-blue-300'
            }`}
          >
            {assignmentType === 'in_house' ? (
              <Wrench className="w-4 h-4" />
            ) : (
              <PhoneCall className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span>{assignmentType === 'in_house' ? 'IN-HOUSE REACTIVE' : 'CONTRACTOR CALLOUT'}</span>
              {assignmentType === 'contractor' && (
                <>
                  <span>·</span>
                  <span className="text-amber-300 font-semibold">{initialRef}</span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold text-white tracking-tight truncate">
              Log Reactive / Contractor Job
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition cursor-pointer"
          aria-label="Close drawer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Form Body */}
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 1: Dispatch Mode (In-House vs External Contractor) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-900 dark:text-white">
              Dispatch Route <span className="text-rose-600">*</span>
            </label>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Choose internal engineer team or external specialist contractor
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              id="callout-assign-inhouse-btn"
              onClick={() => {
                setAssignmentType('in_house');
                setError('');
              }}
              className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
                assignmentType === 'in_house'
                  ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 dark:border-teal-500 ring-1 ring-teal-600/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  assignmentType === 'in_house'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                  In-House Engineer
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Live timer &amp; Engineer Mobile
                </div>
              </div>
            </button>

            <button
              type="button"
              id="callout-assign-contractor-btn"
              onClick={() => {
                setAssignmentType('contractor');
                setError('');
              }}
              className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
                assignmentType === 'contractor'
                  ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-600 dark:border-blue-500 ring-1 ring-blue-600/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  assignmentType === 'contractor'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <PhoneCall className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                  External Contractor
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Vendor SLA &amp; attendance log
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Section 2: Assignment Target Details */}
        {assignmentType === 'in_house' ? (
          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assign Engineer
                  </label>
                  {currentActor && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedEngineerId(isAssignedToSelf ? '' : selfOptionValue)
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                        isAssignedToSelf
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50'
                      }`}
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>{isAssignedToSelf ? 'Assigned to Me' : 'Assign to Me'}</span>
                    </button>
                  )}
                </div>
                <select
                  id="callout-inhouse-engineer-select"
                  value={selectedEngineerId}
                  onChange={(e) => setSelectedEngineerId(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Unassigned (Open Queue — Self-Claim)</option>
                  {currentActor && !selfMember && (
                    <option value={SELF_ASSIGN_VALUE}>{currentActor.name} (Me)</option>
                  )}
                  {canAssignOthers ? (
                    activeTeamMembers.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                        {selfMember?.id === member.id ? ' (Me)' : ''} —{' '}
                        {formatCompanyMemberRoleLabel(member.role)}
                        {member.jobTitle ? ` · ${member.jobTitle}` : ''}
                      </option>
                    ))
                  ) : selfMember ? (
                    <option value={selfMember.id}>
                      {selfMember.name} (Me — {formatCompanyMemberRoleLabel(selfMember.role)})
                    </option>
                  ) : null}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Trade / Discipline
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PublicFaultCategory)}
                  className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {PUBLIC_FAULT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  External Contractor <span className="text-rose-600">*</span>
                </label>
                <select
                  value={selectedContractorId}
                  onChange={(e) => setSelectedContractorId(e.target.value)}
                  required={assignmentType === 'contractor'}
                  className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">-- Choose Contractor From Directory --</option>
                  {contractors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} ({c.tradeCategory})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Date &amp; Time Dispatched <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="datetime-local"
                    value={calloutDateTime}
                    onChange={(e) => setCalloutDateTime(e.target.value)}
                    required
                    className="w-full h-10 pl-9 pr-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>

            {selectedContractor && (
              <div className="space-y-2">
                <div className="px-3 py-2.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-blue-950 dark:text-blue-200 font-mono">
                      {selectedContractor.emergencyPhone || selectedContractor.officePhone || 'No phone on file'}
                    </span>
                    <span className="text-blue-700 dark:text-blue-300 ml-2">
                      Lead: {selectedContractor.primaryContactName || 'Service Desk'} · SLA:{' '}
                      {selectedContractor.slaLevel || 'Standard'}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                    {selectedContractor.tradeCategory}
                  </span>
                </div>

                {contractorGate.blocked && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 space-y-2 text-xs">
                    <div className="font-bold text-rose-900 dark:text-rose-200">
                      Compliance Gate — External Dispatch Blocked
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-rose-800 dark:text-rose-300">
                      {contractorGate.blockReasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    {isAdmin ? (
                      <div className="pt-1.5 border-t border-rose-200 dark:border-rose-800 space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer text-rose-950 dark:text-rose-100 font-semibold">
                          <input
                            type="checkbox"
                            checked={complianceOverrideChecked}
                            onChange={(e) => setComplianceOverrideChecked(e.target.checked)}
                            className="rounded border-rose-400 text-rose-700"
                          />
                          <span>Authorise Admin Compliance Override (logged to audit trail)</span>
                        </label>
                        {complianceOverrideChecked && (
                          <input
                            type="text"
                            value={complianceOverrideReason}
                            onChange={(e) => setComplianceOverrideReason(e.target.value)}
                            placeholder="Mandatory override reason (e.g. Emergency make-safe; updated cert received by email)..."
                            className="w-full px-2.5 py-1.5 rounded-md border border-rose-300 bg-white text-slate-900 text-xs"
                          />
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-rose-700 dark:text-rose-300">
                        Update this supplier&rsquo;s insurance/status in Contractors or ask an Admin to authorise an emergency override.
                      </p>
                    )}
                  </div>
                )}

                {!contractorGate.blocked && contractorGate.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
                    <span className="font-semibold">Compliance Advisory: </span>
                    {contractorGate.warnings.join(' · ')}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Section 3: Location & Optional Linked Equipment Asset */}
        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-slate-500" />
              Equipment Asset{' '}
              <span className="text-[11px] font-normal text-slate-500">(Optional — auto-fills site &amp; contractor)</span>
            </label>
            {selectedAsset && (
              <button
                type="button"
                onClick={handleClearAsset}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Clear Asset
              </button>
            )}
          </div>

          {selectedAsset ? (
            <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-xs text-teal-700 dark:text-teal-400">
                    {selectedAsset.assetCode}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {selectedAsset.assetDescription}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-slate-400" />
                    {selectedAsset.building}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {selectedAsset.location}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                Linked
              </span>
            </div>
          ) : (
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => {
                  setAssetSearch(e.target.value);
                  setIsAssetDropdownOpen(true);
                }}
                onFocus={() => setIsAssetDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setIsAssetDropdownOpen(false), 180)}
                placeholder="Search plant register by code, name, or room..."
                className="w-full h-10 pl-9 pr-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />

              {isAssetDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-20 divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAssets.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">
                      No equipment matching &ldquo;{assetSearch}&rdquo;
                    </div>
                  ) : (
                    filteredAssets.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectAsset(asset);
                        }}
                        className="w-full p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[11px] text-teal-700 dark:text-teal-400">
                              {asset.assetCode}
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {asset.assetDescription}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {asset.building} · {asset.location}
                            {asset.assignedTo ? ` · ${asset.assignedTo}` : ''}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Building & Room / Area */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Building / Site <span className="text-rose-600">*</span>
              </label>
              {availableSites.length > 0 ? (
                <select
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  required
                  className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select building...</option>
                  {availableSites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  {site && !availableSites.includes(site) && <option value={site}>{site}</option>}
                </select>
              ) : (
                <input
                  type="text"
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  placeholder="e.g. Main Building"
                  required
                  className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                placeholder="e.g. Basement Boiler Room, Level 2 Kitchen"
                required
                className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Urgency / Priority */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            Priority &amp; Response SLA <span className="text-rose-600">*</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {REACTIVE_URGENCY_OPTIONS.map((opt) => {
              const isActive = priority === opt.value;
              const slaHint =
                opt.value === 'Emergency'
                  ? 'Immediate / 2h'
                  : opt.value === 'Urgent'
                  ? 'Within 24h'
                  : 'Within 3 days';
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPriority(opt.value)}
                  className={`py-2 px-3 rounded-lg border text-left transition cursor-pointer ${
                    isActive
                      ? opt.value === 'Emergency'
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : opt.value === 'Urgent'
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-teal-700 border-teal-700 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div
                    className={`text-[10px] ${
                      isActive ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {slaHint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 5: Defect / Fault Details */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            Fault &amp; Breakdown Description <span className="text-rose-600">*</span>
          </label>
          <textarea
            rows={3}
            value={defectDescription}
            onChange={(e) => setDefectDescription(e.target.value)}
            required
            placeholder="Describe the defect, alarm codes, observed symptoms, affected floors/areas, or urgent safety concerns..."
            className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {/* Section 6: Logged By */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            Reported / Logged By
          </label>
          <div className="relative">
            <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={loggedBy}
              onChange={(e) => setLoggedBy(e.target.value)}
              className="w-full h-10 pl-9 pr-3 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-10 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={`h-10 px-5 text-xs font-semibold text-white rounded-lg transition flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
              assignmentType === 'in_house'
                ? 'bg-teal-700 hover:bg-teal-800'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Logging Job...</span>
              </>
            ) : assignmentType === 'in_house' ? (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Log In-House Job</span>
              </>
            ) : (
              <>
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Dispatch External Contractor</span>
              </>
            )}
          </button>
        </div>
      </form>
    </SlideOverDrawer>
  );
};
