import React, { useState, useMemo } from 'react';
import { SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus, ContractorSupplier } from '../types';
import { STANDARD_ASSET_SYSTEMS, DEFAULT_BUILDINGS, toNaturalLanguageSystem, getSystemCoverage } from '../utils/assetSystems';
import { SFG20_CODES, formatSFG20Label } from '../utils/sfg20Codes';
import { loadStoredContractors } from '../utils/storage';
import { ChangeConfirmationModal, FieldChangeDiff } from './ChangeConfirmationModal';
import { 
  X, 
  CheckSquare, 
  CheckCircle2, 
  Layers,
  Activity,
  Briefcase,
  Phone,
  AlertTriangle,
  Trash2,
  UserCheck
} from 'lucide-react';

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
    return contractors && contractors.length > 0 ? contractors : loadStoredContractors();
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

  const EXCLUDED_BUILDINGS = new Set(['Goodenough Club', 'Mecklenburgh Square Grounds', 'Estate Overheads', 'London House Kitchen']);

  const buildingOptions = Array.from(new Set([
    ...DEFAULT_BUILDINGS,
    ...availableBuildings
  ].filter((b) => Boolean(b) && !EXCLUDED_BUILDINGS.has(b) && b.trim().toLowerCase() !== 'unassigned'))).sort();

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-2xl border-2 border-slate-200 dark:border-slate-700 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden my-auto">
        
        {/* Header - Bold Typography */}
        <div className="bg-blue-900 dark:bg-blue-950 text-white px-6 py-4 flex items-center justify-between border-b-2 border-blue-950 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-blue-800 dark:bg-blue-900 text-white font-bold shrink-0">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight uppercase">Batch Update Assets</h2>
              <p className="text-xs font-bold text-slate-300 mt-0.5 uppercase tracking-wider">
                Applying updates across {selectedCount} selected items
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white p-1 rounded cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border-2 border-blue-200 dark:border-blue-800/70 rounded-lg text-blue-950 dark:text-blue-200 font-bold uppercase text-[11px]">
            Leave any field blank if you do not wish to modify that attribute.
          </div>

          {/* Building / Premise */}
          <div>
            <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
              Building / Premise
            </label>
            <select
              id="batch-edit-building"
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
            >
              <option value="">NO CHANGE (KEEP CURRENT)</option>
              <option value="Unassigned">UNASSIGNED (AWAITING BUILDING ALLOCATION)</option>
              {buildingOptions.map((b) => (
                <option key={b} value={b}>{b.toUpperCase()}</option>
              ))}
            </select>
          </div>

          {/* Asset System */}
          <div>
            <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
              Asset System / Discipline
            </label>
            <select
              id="batch-edit-asset-system"
              value={assetSystem}
              onChange={(e) => setAssetSystem(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-semibold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
            >
              <option value="">No Change (Keep Current)</option>
              {systemOptions.map((s) => (
                <option key={s} value={s} title={`Covers: ${getSystemCoverage(s)}`}>
                  {s}
                </option>
              ))}
            </select>
            {assetSystem && (
              <div className="mt-1 px-2.5 py-1 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-600 dark:text-slate-400">
                <span className="font-bold text-slate-700 dark:text-slate-200">Covers: </span>
                <span>{getSystemCoverage(assetSystem)}</span>
              </div>
            )}
          </div>

          {/* Set Asset Status */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="batch-edit-asset-status" className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>Set Asset Status</span>
              </label>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Operational State</span>
            </div>
            <select
              id="batch-edit-asset-status"
              value={assetStatus}
              onChange={(e) => setAssetStatus(e.target.value)}
              className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 rounded-lg text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none transition-colors ${
                assetStatus
                  ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 ring-1 ring-blue-700/20'
                  : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <option value="">NO CHANGE (KEEP CURRENT)</option>
              <option value="Active">ACTIVE (OPERATIONAL / IN SERVICE)</option>
              <option value="Under Repair">UNDER REPAIR (DEGRADED / DEFECTIVE)</option>
              <option value="Decommissioned">DECOMMISSIONED (PERMANENTLY RETIRED)</option>
              <option value="Redundant">REDUNDANT (SURPLUS / SPARE CAPACITY)</option>
              <option value="Inactive">INACTIVE (MOTHBALLED / OUT OF SERVICE)</option>
            </select>
            {assetStatus && (
              <div className="mt-1 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span className="font-semibold">
                  {assetStatus === 'Active' && 'Sets selected equipment to operational in-service status.'}
                  {assetStatus === 'Under Repair' && 'Marks equipment as degraded or undergoing active repair work.'}
                  {assetStatus === 'Decommissioned' && 'Permanently retired; automatically excluded from active PPM schedules.'}
                  {assetStatus === 'Redundant' && 'Marked surplus/redundant; excluded from routine active PPM requirements.'}
                  {assetStatus === 'Inactive' && 'Mothballed or temporarily offline.'}
                </span>
                <span className={`ml-2 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 ${
                  assetStatus === 'Active' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800' :
                  assetStatus === 'Under Repair' ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800' :
                  assetStatus === 'Decommissioned' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800' :
                  assetStatus === 'Redundant' ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600' :
                  'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                }`}>
                  {assetStatus}
                </span>
              </div>
            )}
          </div>

          {/* SFG20 Tier */}
          <div>
            <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
              SFG20 Compliance Tier
            </label>
            <select
              value={sfg20Tier}
              onChange={(e) => setSfg20Tier(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
            >
              <option value="">NO CHANGE (KEEP CURRENT)</option>
              <option value="Statutory">STATUTORY (RED)</option>
              <option value="Mandatory">MANDATORY (ORANGE)</option>
              <option value="Discretionary">DISCRETIONARY (BLUE)</option>
            </select>
          </div>

          {/* SFG20 Schedule Code & Discipline */}
          <div>
            <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
              SFG20 Discipline / Schedule Code
            </label>
            <select
              value={sfg20Code}
              onChange={(e) => setSfg20Code(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
            >
              <option value="">NO CHANGE (KEEP CURRENT)</option>
              {SFG20_CODES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.code} — {item.meaning}
                </option>
              ))}
            </select>
          </div>

          {/* BSRIA Risk */}
          <div>
            <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
              BSRIA Risk Criticality
            </label>
            <select
              value={bsriaRisk}
              onChange={(e) => setBsriaRisk(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
            >
              <option value="">NO CHANGE (KEEP CURRENT)</option>
              <option value="Critical">CRITICAL (SCORE 5)</option>
              <option value="High">HIGH (SCORE 4)</option>
              <option value="Medium">MEDIUM (SCORE 3)</option>
              <option value="Low">LOW (SCORE 1-2)</option>
            </select>
          </div>

          {/* PPM Frequency */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                PPM Frequency Interval
              </label>
              <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase">SFG20 Standards</span>
            </div>
            <select
              value={ppmFrequency}
              onChange={(e) => setPpmFrequency(e.target.value)}
              className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 rounded-lg text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none ${
                ppmFrequency === '__auto_sfg20__' ? 'border-blue-700 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 ring-1 ring-blue-700/20' : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <option value="">NO CHANGE (KEEP CURRENT)</option>
              <option value="__auto_sfg20__">⚡ AUTO-ASSIGN ACCORDING TO SFG20 GUIDELINES</option>
              <option value="Daily">DAILY (SFG20 Standard)</option>
              <option value="Weekly">WEEKLY (SFG20 Standard)</option>
              <option value="Monthly">MONTHLY (SFG20 Standard)</option>
              <option value="Bi-Monthly">BI-MONTHLY (SFG20 Standard)</option>
              <option value="Quarterly">QUARTERLY (SFG20 Standard)</option>
              <option value="Semi-Annual">SEMI-ANNUAL (SFG20 Standard)</option>
              <option value="Annual">ANNUAL (SFG20 Standard)</option>
              <option value="2-Year">2-YEAR (SFG20 Standard)</option>
              <option value="3-Year">3-YEAR (SFG20 Standard)</option>
              <option value="5-Year">5-YEAR (SFG20 Standard)</option>
              <option value="None">NONE (REACTIVE ONLY)</option>
            </select>
            {ppmFrequency === '__auto_sfg20__' && (
              <p className="mt-1 text-[10px] text-blue-700 dark:text-blue-400 font-bold">
                Automatically determines standard PPM interval per asset based on SFG20 schedule code &amp; discipline.
              </p>
            )}
          </div>

          {/* Next Due Date */}
          <div>
            <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
              Set Next Due Date
            </label>
            <input
              type="date"
              value={nextDueDate}
              disabled={clearScheduleDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none ${
                clearScheduleDate ? 'opacity-50 bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 cursor-not-allowed' : 'border-slate-200 dark:border-slate-700'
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
                className="rounded text-rose-600 focus:ring-rose-500"
              />
              <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400">
                Clear / Remove Next Service Date (Unschedule PPM for selected assets)
              </span>
            </label>
          </div>

          {/* Assigned Contractor / Supplier */}
          <div className="pt-2 border-t-2 border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="batch-edit-contractor-select" className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>Assigned Contractor / Supplier</span>
              </label>
              <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase">Approved Network / CLOC</span>
            </div>

            <div className="space-y-2">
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
                className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer transition-colors ${
                  clearContractor
                    ? 'opacity-50 bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                    : contractorSelection && contractorSelection !== ''
                    ? 'border-blue-700 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 ring-1 ring-blue-700/20'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <option value="">NO CHANGE (KEEP CURRENT ASSIGNMENT)</option>
                <option value="__UNASSIGN__">🚫 CLEAR / UNASSIGN CONTRACTOR (REMOVE ASSIGNMENT)</option>
                <option value="In-House Estates">🏛️ IN-HOUSE ESTATES TEAM</option>
                <optgroup label="Approved Contractors &amp; Suppliers">
                  {approvedContractors.map((c) => (
                    <option key={c.id} value={c.companyName}>
                      {c.companyName.toUpperCase()} — {c.tradeCategory.toUpperCase()} ({c.status.toUpperCase()})
                    </option>
                  ))}
                </optgroup>
                <option value="__CUSTOM__">➕ ENTER CUSTOM CONTRACTOR / SUPPLIER...</option>
              </select>

              {/* Custom Contractor Text Input when __CUSTOM__ is chosen */}
              {contractorSelection === '__CUSTOM__' && !clearContractor && (
                <div className="animate-fadeIn space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase">
                      Specify Custom Vendor / Supplier Name
                    </span>
                    <button
                      type="button"
                      onClick={() => setContractorSelection('')}
                      className="text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline uppercase cursor-pointer"
                    >
                      ← Back to list
                    </button>
                  </div>
                  <input
                    id="batch-edit-contractor-custom"
                    type="text"
                    value={customContractor}
                    onChange={(e) => setCustomContractor(e.target.value)}
                    placeholder="E.G. APEX ENVIRONMENTAL & HVAC SERVICES LTD"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-blue-600 dark:border-blue-500 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold uppercase focus:ring-1 focus:ring-blue-600 outline-none"
                    autoFocus
                  />
                </div>
              )}

              {/* Clear Contractor Checkbox Toggle */}
              <label className="flex items-center gap-2 mt-1 cursor-pointer">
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
                  className="rounded text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400">
                  Clear / Unassign Contractor (Set to Unassigned across selected assets)
                </span>
              </label>

              {/* Active Selection Details Preview */}
              {matchedContractor && !clearContractor && (
                <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg space-y-2 animate-fadeIn">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-slate-900 dark:text-white text-xs uppercase">{matchedContractor.companyName}</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
                          {matchedContractor.tradeCategory}
                        </span>
                      </div>
                      {matchedContractor.primaryContactName && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium mt-0.5">
                          Lead Contact: <strong className="text-slate-800 dark:text-slate-200">{matchedContractor.primaryContactName}</strong>
                        </p>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 ${
                      matchedContractor.status === 'Active' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800' :
                      matchedContractor.status === 'Suspended' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800' :
                      'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600'
                    }`}>
                      {matchedContractor.status}
                    </span>
                  </div>

                  {matchedContractor.status === 'Suspended' && (
                    <div className="p-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded text-[10px] text-rose-900 dark:text-rose-200 font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>Warning: This contractor is currently marked as Suspended in the CAFM vendor directory.</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-bold text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
                    {matchedContractor.officePhone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>Office: {matchedContractor.officePhone}</span>
                      </span>
                    )}
                    {matchedContractor.emergencyPhone && (
                      <span className="flex items-center gap-1 text-red-700 dark:text-red-400">
                        <Phone className="w-3 h-3 text-red-600 dark:text-red-400" />
                        <span>24/7 Emergency: {matchedContractor.emergencyPhone}</span>
                      </span>
                    )}
                    {matchedContractor.slaLevel && (
                      <span className="text-blue-700 dark:text-blue-400">
                        SLA: {matchedContractor.slaLevel}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {contractorSelection === 'In-House Estates' && !clearContractor && (
                <div className="mt-2 p-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg text-[11px] text-blue-900 dark:text-blue-200 font-bold flex items-center gap-2 animate-fadeIn">
                  <UserCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Assigned to Estates CAFM Internal Estates Maintenance Team &amp; Duty Engineers.</span>
                </div>
              )}

              {(clearContractor || contractorSelection === '__UNASSIGN__') && (
                <div className="mt-2 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-[11px] text-rose-900 dark:text-rose-200 font-bold flex items-center gap-2 animate-fadeIn">
                  <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>Will unassign and clear contractor on all {selectedCount} selected assets.</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-900 z-10">
            <button
              id="batch-edit-cancel-btn"
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition-colors uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="batch-edit-submit-btn"
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Apply to {selectedCount} Assets</span>
            </button>
          </div>

        </form>

      </div>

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
    </div>
  );
};
