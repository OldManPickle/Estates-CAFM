import React, { useState, useMemo } from 'react';
import { SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus, ContractorSupplier } from '../types';
import { STANDARD_ASSET_SYSTEMS, toNaturalLanguageSystem, getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { SFG20_CODES } from '../utils/sfg20Codes';
import { ChangeConfirmationModal, FieldChangeDiff } from './ChangeConfirmationModal';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  X,
  CheckCircle2,
  Phone,
  AlertTriangle,
  Trash2,
  UserCheck,
  Info,
} from 'lucide-react';

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors cursor-pointer';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

interface BatchEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCount: number;
  availableBuildings?: string[];
  availableSystems?: string[];
  contractors?: ContractorSupplier[];
  onApplyBatch: (updates: {
    sfg20Tier?: SFG20Tier;
    sfg20Code?: string;
    bsriaRisk?: BSRIARisk;
    ppmFrequency?: PPMFrequency;
    assetStatus?: AssetStatus;
    assignedTo?: string;
    nextDueDate?: string;
    building?: string;
    assetSystem?: string;
  }) => void;
}

export const BatchEditModal: React.FC<BatchEditModalProps> = ({
  isOpen,
  onClose,
  selectedCount,
  availableBuildings = [],
  availableSystems = [],
  contractors,
  onApplyBatch,
}) => {
  const [sfg20Tier, setSfg20Tier] = useState<string>('');
  const [sfg20Code, setSfg20Code] = useState<string>('');
  const [bsriaRisk, setBsriaRisk] = useState<string>('');
  const [ppmFrequency, setPpmFrequency] = useState<string>('');
  const [assetStatus, setAssetStatus] = useState<string>('');
  const [contractorSelection, setContractorSelection] = useState<string>('');
  const [customContractor, setCustomContractor] = useState<string>('');
  const [clearContractor, setClearContractor] = useState<boolean>(false);
  const [nextDueDate, setNextDueDate] = useState<string>('');
  const [clearScheduleDate, setClearScheduleDate] = useState<boolean>(false);
  const [building, setBuilding] = useState<string>('');
  const [assetSystem, setAssetSystem] = useState<string>('');
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);
  const [pendingChanges, setPendingChanges] = useState<FieldChangeDiff[]>([]);
  const [pendingUpdates, setPendingUpdates] = useState<any>(null);

  const effectiveContractors = useMemo(() => {
    return Array.isArray(contractors) ? contractors : [];
  }, [contractors]);

  const approvedContractors = useMemo(() => {
    return [...effectiveContractors].sort((a, b) => a.companyName.localeCompare(b.companyName));
  }, [effectiveContractors]);

  const matchedContractor = useMemo(() => {
    if (!contractorSelection || contractorSelection === '__CUSTOM__' || contractorSelection === '__UNASSIGN__' || contractorSelection === 'In-House Estates') {
      return null;
    }
    return approvedContractors.find(
      (c) => c.companyName.toLowerCase() === contractorSelection.trim().toLowerCase()
    );
  }, [contractorSelection, approvedContractors]);

  const buildingOptions = useMemo(() => {
    return Array.from(
      new Set(
        availableBuildings
          .filter((b) => Boolean(b) && !isUnassignedBuilding(b))
          .map((b) => b.trim())
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [availableBuildings]);

  // Combined Natural Language System Presets
  const systemOptions = Array.from(new Set([
    ...STANDARD_ASSET_SYSTEMS,
    ...availableSystems.map(toNaturalLanguageSystem)
  ].filter(Boolean))).sort();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updates: any = {};
    const diffs: FieldChangeDiff[] = [];

    if (sfg20Tier) {
      updates.sfg20Tier = sfg20Tier as SFG20Tier;
      diffs.push({ fieldName: 'sfg20Tier', label: 'SFG20 Statutory Tier', oldValue: '(Current Values)', newValue: sfg20Tier });
    }
    if (sfg20Code) {
      updates.sfg20Code = sfg20Code;
      diffs.push({ fieldName: 'sfg20Code', label: 'SFG20 Code', oldValue: '(Current Values)', newValue: sfg20Code });
    }
    if (bsriaRisk) {
      updates.bsriaRisk = bsriaRisk as BSRIARisk;
      const scores: Record<BSRIARisk, number> = { Critical: 5, High: 4, Medium: 3, Low: 1 };
      updates.bsriaScore = scores[bsriaRisk as BSRIARisk];
      diffs.push({ fieldName: 'bsriaRisk', label: 'BSRIA Risk Score', oldValue: '(Current Values)', newValue: bsriaRisk });
    }
    if (ppmFrequency) {
      updates.ppmFrequency = ppmFrequency as PPMFrequency;
      diffs.push({ fieldName: 'ppmFrequency', label: 'PPM Frequency', oldValue: '(Current Values)', newValue: ppmFrequency });
    }
    if (assetStatus) {
      updates.assetStatus = assetStatus as AssetStatus;
      diffs.push({ fieldName: 'assetStatus', label: 'Operational Status', oldValue: '(Current Values)', newValue: assetStatus });
    }
    
    // Assigned Contractor / Supplier resolution
    if (clearContractor || contractorSelection === '__UNASSIGN__') {
      updates.assignedTo = '';
      diffs.push({ fieldName: 'assignedTo', label: 'Assigned Contractor', oldValue: '(Current Assigned)', newValue: 'Clear / Unassigned' });
    } else if (contractorSelection === '__CUSTOM__') {
      if (customContractor.trim()) {
        updates.assignedTo = customContractor.trim();
        diffs.push({ fieldName: 'assignedTo', label: 'Assigned Contractor', oldValue: '(Current Values)', newValue: customContractor.trim() });
      }
    } else if (contractorSelection.trim()) {
      updates.assignedTo = contractorSelection.trim();
      diffs.push({ fieldName: 'assignedTo', label: 'Assigned Contractor', oldValue: '(Current Values)', newValue: contractorSelection.trim() });
    }

    if (clearScheduleDate) {
      updates.nextDueDate = '';
      diffs.push({ fieldName: 'nextDueDate', label: 'Next Service Date', oldValue: '(Scheduled Dates)', newValue: 'Clear Scheduled Date' });
    } else if (nextDueDate) {
      updates.nextDueDate = nextDueDate;
      diffs.push({ fieldName: 'nextDueDate', label: 'Next Service Date', oldValue: '(Current Values)', newValue: nextDueDate });
    }
    if (building) {
      updates.building = building;
      diffs.push({ fieldName: 'building', label: 'Building Location', oldValue: '(Current Locations)', newValue: building });
    }
    if (assetSystem) {
      updates.assetSystem = toNaturalLanguageSystem(assetSystem);
      diffs.push({ fieldName: 'assetSystem', label: 'Asset System', oldValue: '(Current Systems)', newValue: toNaturalLanguageSystem(assetSystem) });
    }

    if (diffs.length > 0) {
      setPendingChanges(diffs);
      setPendingUpdates(updates);
      setIsConfirmModalOpen(true);
    } else {
      onClose();
    }
  };

  const handleExecuteBatchConfirm = () => {
    setIsConfirmModalOpen(false);
    if (pendingUpdates) {
      onApplyBatch(pendingUpdates);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <SlideOverDrawer
        size="xl"
        closeOnEscape={!isConfirmModalOpen}
        ariaLabel="Batch Update Assets"
        onClose={onClose}
      >
        
        {/* Unified Black Window Header */}
        <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-blue-600/20 border-blue-500/40 text-blue-300">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-slate-400">
                  <span>BULK UPDATE</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-semibold tabular-nums text-blue-300">
                    {selectedCount} {selectedCount === 1 ? 'ASSET' : 'ASSETS'} SELECTED
                  </span>
                </div>
                <h2 className="text-base font-bold tracking-tight text-white mt-0.5 leading-snug truncate">
                  Batch Update Assets
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              title="Close drawer"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Form Shell with Scrollable Body + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
            <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Info className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <span>Leave any field unchanged if you do not wish to overwrite that attribute on the selected assets.</span>
            </div>

            {/* Building / Premise */}
            <div>
              <label htmlFor="batch-edit-building" className={`${LABEL_CLASS} mb-1.5`}>
                Building / Premise
              </label>
              <select
                id="batch-edit-building"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">No change (keep current)</option>
                <option value="Unassigned">Unassigned (awaiting building allocation)</option>
                {buildingOptions.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Asset System */}
            <div>
              <label htmlFor="batch-edit-asset-system" className={`${LABEL_CLASS} mb-1.5`}>
                Asset System / Discipline
              </label>
              <select
                id="batch-edit-asset-system"
                value={assetSystem}
                onChange={(e) => setAssetSystem(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">No change (keep current)</option>
                {systemOptions.map((s) => (
                  <option key={s} value={s} title={`Covers: ${getSystemCoverage(s)}`}>
                    {s}
                  </option>
                ))}
              </select>
              {assetSystem && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Covers:</span>{' '}
                  {getSystemCoverage(assetSystem)}
                </p>
              )}
            </div>

            {/* Set Asset Status */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="batch-edit-asset-status" className={LABEL_CLASS}>
                  Operational Status
                </label>
                {assetStatus && (
                  <span
                    className={`text-xs font-medium ${
                      assetStatus === 'Active'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : assetStatus === 'Under Repair'
                        ? 'text-amber-700 dark:text-amber-400'
                        : assetStatus === 'Decommissioned'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Will set to {assetStatus}
                  </span>
                )}
              </div>
              <select
                id="batch-edit-asset-status"
                value={assetStatus}
                onChange={(e) => setAssetStatus(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">No change (keep current)</option>
                <option value="Active">Active (Operational / in service)</option>
                <option value="Under Repair">Under Repair (Degraded / defective)</option>
                <option value="Decommissioned">Decommissioned (Permanently retired)</option>
                <option value="Redundant">Redundant (Surplus / spare capacity)</option>
                <option value="Inactive">Inactive (Mothballed / out of service)</option>
              </select>
              {assetStatus && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {assetStatus === 'Active' && 'Sets selected equipment to operational in-service status.'}
                  {assetStatus === 'Under Repair' && 'Marks equipment as degraded or undergoing active repair work.'}
                  {assetStatus === 'Decommissioned' && 'Permanently retired; automatically excluded from active PPM schedules.'}
                  {assetStatus === 'Redundant' && 'Marked surplus/redundant; excluded from routine active PPM requirements.'}
                  {assetStatus === 'Inactive' && 'Mothballed or temporarily offline.'}
                </p>
              )}
            </div>

            {/* Compliance Section */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Compliance &amp; Scheduling
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* SFG20 Tier */}
                <div>
                  <label htmlFor="batch-edit-sfg20-tier" className={`${LABEL_CLASS} mb-1.5`}>
                    SFG20 Compliance Tier
                  </label>
                  <select
                    id="batch-edit-sfg20-tier"
                    value={sfg20Tier}
                    onChange={(e) => setSfg20Tier(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="">No change (keep current)</option>
                    <option value="Statutory">Statutory (Legal requirement)</option>
                    <option value="Mandatory">Mandatory (Business critical)</option>
                    <option value="Discretionary">Discretionary (Good practice)</option>
                  </select>
                </div>

                {/* BSRIA Risk */}
                <div>
                  <label htmlFor="batch-edit-bsria-risk" className={`${LABEL_CLASS} mb-1.5`}>
                    BSRIA Criticality Risk
                  </label>
                  <select
                    id="batch-edit-bsria-risk"
                    value={bsriaRisk}
                    onChange={(e) => setBsriaRisk(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="">No change (keep current)</option>
                    <option value="Critical">Critical (Score 5)</option>
                    <option value="High">High (Score 4)</option>
                    <option value="Medium">Medium (Score 3)</option>
                    <option value="Low">Low (Score 1–2)</option>
                  </select>
                </div>
              </div>

              {/* SFG20 Schedule Code */}
              <div>
                <label htmlFor="batch-edit-sfg20-code" className={`${LABEL_CLASS} mb-1.5`}>
                  SFG20 Schedule Code &amp; Discipline
                </label>
                <select
                  id="batch-edit-sfg20-code"
                  value={sfg20Code}
                  onChange={(e) => setSfg20Code(e.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="">No change (keep current)</option>
                  {SFG20_CODES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} — {item.meaning}
                    </option>
                  ))}
                </select>
              </div>

              {/* PPM Frequency */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="batch-edit-ppm-freq" className={LABEL_CLASS}>
                    PPM Frequency Interval
                  </label>
                  <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">SFG20 standards</span>
                </div>
                <select
                  id="batch-edit-ppm-freq"
                  value={ppmFrequency}
                  onChange={(e) => setPpmFrequency(e.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="">No change (keep current)</option>
                  <option value="__auto_sfg20__">Auto-assign from SFG20 guidelines</option>
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Bi-Monthly">Bi-Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="Semi-Annual">Semi-Annual</option>
                  <option value="Annual">Annual</option>
                  <option value="2-Year">2-Year</option>
                  <option value="3-Year">3-Year</option>
                  <option value="5-Year">5-Year</option>
                  <option value="None">None (reactive only)</option>
                </select>
                {ppmFrequency === '__auto_sfg20__' && (
                  <p className="mt-1.5 text-xs text-blue-700 dark:text-blue-400">
                    Automatically determines the recommended PPM interval per asset based on its SFG20 schedule code and discipline.
                  </p>
                )}
              </div>

              {/* Next Due Date */}
              <div>
                <label htmlFor="batch-edit-next-due" className={`${LABEL_CLASS} mb-1.5`}>
                  Next Service Due Date
                </label>
                <input
                  id="batch-edit-next-due"
                  type="date"
                  value={nextDueDate}
                  disabled={clearScheduleDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums ${
                    clearScheduleDate ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800/50' : ''
                  }`}
                />
                <label className="flex items-center gap-2 mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearScheduleDate}
                    onChange={(e) => {
                      setClearScheduleDate(e.target.checked);
                      if (e.target.checked) setNextDueDate('');
                    }}
                    className="rounded border-slate-300 dark:border-slate-600 text-red-600 focus:ring-red-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="text-xs font-medium text-red-700 dark:text-red-400">
                    Clear next service date (unschedule PPM for selected assets)
                  </span>
                </label>
              </div>
            </div>

            {/* Assigned Contractor / Supplier */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="batch-edit-contractor-select" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Assigned Contractor / Team
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400">Approved directory</span>
              </div>

              <select
                id="batch-edit-contractor-select"
                value={clearContractor ? '__UNASSIGN__' : contractorSelection}
                disabled={clearContractor}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__UNASSIGN__') {
                    setClearContractor(true);
                    setContractorSelection('__UNASSIGN__');
                  } else {
                    setClearContractor(false);
                    setContractorSelection(val);
                  }
                }}
                className={`${SELECT_CLASS} ${
                  clearContractor ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800/50' : ''
                }`}
              >
                <option value="">No change (keep current assignment)</option>
                <option value="__UNASSIGN__">Clear / Unassign contractor</option>
                <option value="In-House Estates">In-House Estates Team</option>
                <optgroup label="Approved Contractors &amp; Suppliers">
                  {approvedContractors.map((c) => (
                    <option key={c.id} value={c.companyName}>
                      {c.companyName} — {c.tradeCategory} ({c.status})
                    </option>
                  ))}
                </optgroup>
                <option value="__CUSTOM__">+ Enter custom contractor / supplier…</option>
              </select>

              {/* Custom Contractor Text Input when __CUSTOM__ is chosen */}
              {contractorSelection === '__CUSTOM__' && !clearContractor && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="batch-edit-contractor-custom" className={LABEL_CLASS}>
                      Custom Vendor / Supplier Name
                    </label>
                    <button
                      type="button"
                      onClick={() => setContractorSelection('')}
                      className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Back to list
                    </button>
                  </div>
                  <input
                    id="batch-edit-contractor-custom"
                    type="text"
                    value={customContractor}
                    onChange={(e) => setCustomContractor(e.target.value)}
                    placeholder="e.g. Apex Environmental & HVAC Services Ltd"
                    className={INPUT_CLASS}
                    autoFocus
                  />
                </div>
              )}

              {/* Clear Contractor Checkbox Toggle */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  id="batch-edit-clear-contractor-chk"
                  type="checkbox"
                  checked={clearContractor}
                  onChange={(e) => {
                    setClearContractor(e.target.checked);
                    if (e.target.checked) {
                      setContractorSelection('__UNASSIGN__');
                    } else if (contractorSelection === '__UNASSIGN__') {
                      setContractorSelection('');
                    }
                  }}
                  className="rounded border-slate-300 dark:border-slate-600 text-red-600 focus:ring-red-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-xs font-medium text-red-700 dark:text-red-400">
                  Clear / unassign contractor across selected assets
                </span>
              </label>

              {/* Active Selection Details Preview */}
              {matchedContractor && !clearContractor && (
                <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {matchedContractor.companyName}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          · {matchedContractor.tradeCategory}
                        </span>
                      </div>
                      {matchedContractor.primaryContactName && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          Lead contact:{' '}
                          <span className="font-medium text-slate-900 dark:text-slate-200">
                            {matchedContractor.primaryContactName}
                          </span>
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        matchedContractor.status === 'Active'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : matchedContractor.status === 'Suspended'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {matchedContractor.status}
                    </span>
                  </div>

                  {matchedContractor.status === 'Suspended' && (
                    <div className="p-2.5 bg-red-50/90 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                      <span>This contractor is currently marked as Suspended in the vendor directory.</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-700/80">
                    {matchedContractor.officePhone && (
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>Office: {matchedContractor.officePhone}</span>
                      </span>
                    )}
                    {matchedContractor.emergencyPhone && (
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-red-700 dark:text-red-400 font-medium">
                        <Phone className="w-3.5 h-3.5" />
                        <span>24/7: {matchedContractor.emergencyPhone}</span>
                      </span>
                    )}
                    {matchedContractor.slaLevel && (
                      <span className="text-blue-700 dark:text-blue-400 font-medium">
                        SLA: {matchedContractor.slaLevel}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {contractorSelection === 'In-House Estates' && !clearContractor && (
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl text-xs text-blue-900 dark:text-blue-200 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Assigned to internal Estates Maintenance Team &amp; duty engineers.</span>
                </div>
              )}

              {(clearContractor || contractorSelection === '__UNASSIGN__') && (
                <div className="p-3 bg-red-50/80 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-900 dark:text-red-200 flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                  <span>Will unassign and clear contractor on all {selectedCount} selected assets.</span>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex items-center justify-end gap-2.5">
            <button
              id="batch-edit-cancel-btn"
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="batch-edit-submit-btn"
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Apply to {selectedCount} {selectedCount === 1 ? 'Asset' : 'Assets'}</span>
            </button>
          </footer>
        </form>

      </SlideOverDrawer>

      {/* Change Confirmation Modal */}
      <ChangeConfirmationModal
        isOpen={isConfirmModalOpen}
        title="Review & Confirm Bulk Updates"
        subtitle={`Please verify the batch modifications to be applied across ${selectedCount} selected assets.`}
        targetLabel={`${selectedCount} Selected Assets`}
        changes={pendingChanges}
        onConfirm={handleExecuteBatchConfirm}
        onCancel={() => setIsConfirmModalOpen(false)}
        confirmLabel={`YES, Apply to ${selectedCount} Assets`}
        cancelLabel="NO, Return to Form"
      />
    </>
  );
};
