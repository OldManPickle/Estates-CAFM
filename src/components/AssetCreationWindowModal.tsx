import React, { useState, useEffect } from 'react';
import { AssetItem, SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus, MaintenanceLogEntry } from '../types';
import { STANDARD_ASSET_SYSTEMS, toNaturalLanguageSystem, getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { SFG20_CODES, getSFG20Meaning, getSFG20Code, inferSFG20Frequency } from '../utils/sfg20Codes';
import { calculateDefaultNextDueDate } from '../utils/dateUtils';
import { ConfirmationDialog } from './ConfirmationDialog';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  X,
  Clock,
  ShieldAlert,
  User,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Tag,
  AlertTriangle,
  Check,
  QrCode,
  RefreshCw,
  Info,
} from 'lucide-react';

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors cursor-pointer';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

export interface AssetCreationWindowModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateAsset: (newAsset: AssetItem, options?: { openQR?: boolean; addAnother?: boolean }) => void;
  availableBuildings?: string[];
  availableSystems?: string[];
  existingAssetCodes?: string[];
  existingAssets?: AssetItem[];
}

export const AssetCreationWindowModal: React.FC<AssetCreationWindowModalProps> = ({
  isOpen,
  onClose,
  onCreateAsset,
  availableBuildings = [],
  availableSystems = [],
  existingAssetCodes = [],
  existingAssets = [],
}) => {
  const buildingOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const b of availableBuildings) {
      if (b && !isUnassignedBuilding(b)) {
        set.add(b.trim());
      }
    }
    for (const a of existingAssets) {
      if (a.building && !isUnassignedBuilding(a.building)) {
        set.add(a.building.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [availableBuildings, existingAssets]);

  const systemOptions = Array.from(new Set([
    ...STANDARD_ASSET_SYSTEMS,
    ...availableSystems.map(toNaturalLanguageSystem),
  ].filter(Boolean))).sort();

  // Helper to generate a clean, sensible asset code suggestion derived strictly from the active company's building
  const generateSuggestedCode = (buildingName: string, system: string) => {
    const words = (buildingName || '')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    let bldgCode = 'SITE';
    if (words.length >= 2) {
      bldgCode = words
        .slice(0, 3)
        .map((w) => w[0])
        .join('')
        .toUpperCase();
    } else if (words.length === 1) {
      bldgCode = words[0].slice(0, 3).toUpperCase();
    }

    let sysCode = 'EQP';
    if (system.toLowerCase().includes('heat') || system.toLowerCase().includes('boiler')) sysCode = 'HEAT';
    else if (system.toLowerCase().includes('hvac') || system.toLowerCase().includes('vent')) sysCode = 'AHU';
    else if (system.toLowerCase().includes('water') || system.toLowerCase().includes('legion')) sysCode = 'WATR';
    else if (system.toLowerCase().includes('elect')) sysCode = 'ELEC';
    else if (system.toLowerCase().includes('lift') || system.toLowerCase().includes('loler')) sysCode = 'LIFT';
    else if (system.toLowerCase().includes('fire')) sysCode = 'FIRE';
    else if (system.toLowerCase().includes('access') || system.toLowerCase().includes('door')) sysCode = 'ACCE';

    const randomSuffix = Math.floor(100 + Math.random() * 900);
    return `AST-${bldgCode}-${sysCode}-${randomSuffix}`;
  };

  const getInitialDueDate = (frequency: PPMFrequency): string => {
    return calculateDefaultNextDueDate(frequency);
  };

  // Form State
  const [assetCode, setAssetCode] = useState<string>('');
  const [assetDescription, setAssetDescription] = useState<string>('');
  const [building, setBuilding] = useState<string>(() => buildingOptions[0] || 'Unassigned');
  const [isCustomBuilding, setIsCustomBuilding] = useState<boolean>(() => buildingOptions.length === 0);
  const [customBuildingText, setCustomBuildingText] = useState<string>('');
  
  const [location, setLocation] = useState<string>('');

  // Auto-populate locations based on selected building
  const availableLocationsForBuilding = React.useMemo(() => {
    if (!existingAssets || existingAssets.length === 0) return [];
    const activeBldg = (isCustomBuilding ? customBuildingText : building).trim().toLowerCase();
    const set = new Set<string>();
    existingAssets.forEach((a) => {
      const aBldg = (a.building || '').trim().toLowerCase();
      if ((!activeBldg || aBldg === activeBldg) && a.location && a.location.trim()) {
        const loc = a.location.trim();
        if (loc.toLowerCase() !== 'estate overheads' && loc.toLowerCase() !== 'estate overhead') {
          set.add(loc);
        }
      }
    });
    return Array.from(set).sort();
  }, [existingAssets, isCustomBuilding, customBuildingText, building]);
  const [assetSystem, setAssetSystem] = useState<string>(() => systemOptions[0] || 'Heating & Boilers');
  const [isCustomSystem, setIsCustomSystem] = useState<boolean>(false);
  const [customSystemText, setCustomSystemText] = useState<string>('');
  
  const [assetStatus, setAssetStatus] = useState<AssetStatus>('Active');
  const [assetGroup, setAssetGroup] = useState<string>('Physical Asset');
  const [isVirtualParent, setIsVirtualParent] = useState<boolean>(false);
  const [assetQuantity, setAssetQuantity] = useState<number>(1);

  // PPM Scheduling
  const [ppmFrequency, setPpmFrequency] = useState<PPMFrequency>('Quarterly');
  const [nextDueDate, setNextDueDate] = useState<string>(() => getInitialDueDate('Quarterly'));
  const [lastCompletedDate, setLastCompletedDate] = useState<string>('');
  const [estimatedHours, setEstimatedHours] = useState<number | undefined>(1.5);
  const [assignedTo, setAssignedTo] = useState<string>('In-House Estates');
  const [permitRequired, setPermitRequired] = useState<string>('None');

  // Compliance & Risk
  const [sfg20Tier, setSfg20Tier] = useState<SFG20Tier>('Mandatory');
  const [sfg20Code, setSfg20Code] = useState<string>('HEAT');
  const [bsriaRisk, setBsriaRisk] = useState<BSRIARisk>('Medium');
  const [bsriaScore, setBsriaScore] = useState<number>(3);

  // CLOC & Notes
  const [clocOwner, setClocOwner] = useState<string>('Estates Maintenance Lead');
  const [maintenanceNotes, setMaintenanceNotes] = useState<string>('');

  // Initial Commissioning Log
  const [addCommissioningLog, setAddCommissioningLog] = useState<boolean>(true);
  const [commissioningNotes, setCommissioningNotes] = useState<string>('Initial asset commissioning and baseline inspection completed. Equipment registered in CAFM.');

  // Window State
  const [activeTab, setActiveTab] = useState<'info' | 'ppm' | 'compliance' | 'cloc'>('info');
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string>('');
  const [codeWarning, setCodeWarning] = useState<string>('');
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    asset: AssetItem;
    options?: { openQR?: boolean; addAnother?: boolean };
  } | null>(null);

  // Auto initialize code on mount
  useEffect(() => {
    if (isOpen) {
      const hasCompanyBuildings = buildingOptions.length > 0;
      const initialBldg = hasCompanyBuildings ? buildingOptions[0] : 'Unassigned';
      const initialSys = systemOptions[0] || 'Heating, Ventilation, Air Conditioning & Mechanical';
      setIsCustomBuilding(!hasCompanyBuildings);
      setCustomBuildingText('');
      setBuilding(initialBldg);
      setAssetSystem(initialSys);
      setAssetCode(generateSuggestedCode(hasCompanyBuildings ? initialBldg : 'SITE', initialSys));
      setNextDueDate(getInitialDueDate('Quarterly'));
      setSfg20Code(getSFG20Code(initialSys));
      setActiveTab('info');
      setValidationError('');
      setCodeWarning('');
    }
  }, [isOpen, buildingOptions]);

  // Update SFG20 Code and Frequency Suggestion when system changes
  const handleSystemChange = (newSys: string) => {
    setAssetSystem(newSys);
    const code = getSFG20Code(newSys);
    setSfg20Code(code);
    const recommendedFreq = inferSFG20Frequency(assetDescription, newSys, assetGroup, code, sfg20Tier);
    setPpmFrequency(recommendedFreq);
    setNextDueDate(getInitialDueDate(recommendedFreq));
  };

  // Re-roll Code Helper
  const handleRegenerateCode = () => {
    const activeBldg = isCustomBuilding ? customBuildingText : building;
    const activeSys = isCustomSystem ? customSystemText : assetSystem;
    const newCode = generateSuggestedCode(activeBldg || 'EST', activeSys || 'EQP');
    setAssetCode(newCode);
    setCodeWarning('');
  };

  // Check code uniqueness on change
  const handleCodeChange = (val: string) => {
    const trimmed = val.trim().toUpperCase();
    setAssetCode(trimmed);
    if (trimmed && existingAssetCodes.some((c) => c.toUpperCase() === trimmed)) {
      setCodeWarning(`Asset code "${trimmed}" already exists in CAFM register. Please use a unique identifier.`);
    } else {
      setCodeWarning('');
    }
  };

  // Quick Date Helpers for PLR
  const setQuickDateMonths = (months: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    setNextDueDate(d.toISOString().split('T')[0]);
  };

  const handleSetDateToday = () => {
    setNextDueDate(new Date().toISOString().split('T')[0]);
  };

  // Submission handler
  const handleCreate = (e?: React.FormEvent, options?: { openQR?: boolean; addAnother?: boolean }) => {
    if (e) e.preventDefault();

    const finalBuilding = (isCustomBuilding ? customBuildingText.trim() : building.trim());
    const finalSystem = toNaturalLanguageSystem(isCustomSystem ? customSystemText.trim() : assetSystem.trim());
    const finalCode = assetCode.trim().toUpperCase();
    const finalDesc = assetDescription.trim();
    const finalLocation = location.trim();

    // Validation
    if (!finalCode) {
      setValidationError('Asset Code is required.');
      setActiveTab('info');
      return;
    }
    if (!finalDesc) {
      setValidationError('Asset Description is required.');
      setActiveTab('info');
      return;
    }
    if (!finalBuilding) {
      setValidationError('Building / Premise is required.');
      setActiveTab('info');
      return;
    }
    if (!finalLocation) {
      setValidationError('Location / Room / Area is required.');
      setActiveTab('info');
      return;
    }
    if (!finalSystem) {
      setValidationError('Asset System / Discipline is required.');
      setActiveTab('info');
      return;
    }
    if (!nextDueDate) {
      setValidationError('Next Due Date is required for Planned Maintenance scheduling.');
      setActiveTab('ppm');
      return;
    }

    setValidationError('');

    const initialLogs: MaintenanceLogEntry[] = [];
    if (addCommissioningLog && commissioningNotes.trim()) {
      initialLogs.push({
        id: `log-init-${Date.now()}`,
        completedDate: lastCompletedDate || new Date().toISOString().split('T')[0],
        notes: commissioningNotes.trim(),
        performedBy: assignedTo || 'In-House Estates',
        workOrderNumber: 'WO-COMMISSIONING-001',
        conditionFound: 'Commissioned & Verified / Pass',
        createdAt: new Date().toISOString(),
      });
    }

    const newAsset: AssetItem = {
      id: `AST-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      assetCode: finalCode,
      assetDescription: finalDesc,
      building: finalBuilding,
      location: finalLocation,
      assetSystem: finalSystem,
      assetStatus,
      assetGroup: assetGroup.trim() || 'Physical Asset',
      isVirtualParent,
      assetQuantity: Number(assetQuantity) || 1,
      sfg20Tier,
      sfg20Code,
      bsriaRisk,
      bsriaScore,
      ppmFrequency,
      nextDueDate,
      lastCompletedDate: lastCompletedDate || (addCommissioningLog ? new Date().toISOString().split('T')[0] : undefined),
      assignedTo: assignedTo.trim() || 'In-House Estates',
      permitRequired: permitRequired.trim() || 'None',
      estimatedHours: estimatedHours || 1,
      clocOwner: clocOwner.trim() || 'Estates Maintenance Lead',
      maintenanceNotes: maintenanceNotes.trim() || undefined,
      maintenanceLogs: initialLogs,
      updatedAt: new Date().toISOString(),
    };

    // Open confirmation step before merging into the main CAFM database
    setPendingConfirmation({
      asset: newAsset,
      options,
    });
  };

  const handleFinalConfirmAndMerge = () => {
    if (!pendingConfirmation) return;
    const { asset, options } = pendingConfirmation;
    setPendingConfirmation(null);

    if (options?.addAnother) {
      onCreateAsset(asset, { addAnother: true });
      // Reset form for next entry
      setAssetDescription('');
      setLocation('');
      setMaintenanceNotes('');
      setAssetCode(generateSuggestedCode(asset.building, asset.assetSystem));
      setActiveTab('info');
    } else {
      onCreateAsset(asset, { openQR: options?.openQR });
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <SlideOverDrawer
        id="new-asset-window-overlay"
        panelId="new-asset-window"
        size="3xl"
        isMaximized={isMaximized}
        closeOnEscape={!pendingConfirmation}
        ariaLabelledBy="new-asset-window-title"
        onClose={onClose}
      >
        
        {/* Unified Black Window Header */}
        <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-teal-600/20 border-teal-500/40 text-teal-300 mt-0.5">
                <Tag className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-slate-400">
                  <span>NEW ASSET</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-semibold text-teal-300">
                    {assetCode || 'GC-NEW-ASSET'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300 truncate max-w-[16rem]">
                    {(isCustomBuilding ? customBuildingText : building) || 'Unassigned'}
                  </span>
                </div>
                <h2
                  id="new-asset-window-title"
                  className="text-base font-bold tracking-tight text-white mt-0.5 leading-snug break-words"
                >
                  {assetDescription || 'Register New Estate Infrastructure Asset'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                id="new-asset-window-maximize-btn"
                onClick={() => setIsMaximized(!isMaximized)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
                aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                id="new-asset-window-close-btn"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close drawer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Underline Tab Bar */}
        <nav
          aria-label="New asset registration sections"
          className="shrink-0 bg-slate-50/70 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 overflow-x-auto no-scrollbar"
        >
          <div className="flex items-center justify-between gap-4 min-w-max">
            <div className="flex items-center gap-1">
              <button
                type="button"
                id="tab-new-asset-info"
                onClick={() => setActiveTab('info')}
                className={`border-b-2 -mb-px py-3 px-3 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'info'
                    ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-300'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span>Details</span>
              </button>

              <button
                type="button"
                id="tab-new-asset-ppm"
                onClick={() => setActiveTab('ppm')}
                className={`border-b-2 -mb-px py-3 px-3 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'ppm'
                    ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-300'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>PPM Schedule</span>
              </button>

              <button
                type="button"
                id="tab-new-asset-compliance"
                onClick={() => setActiveTab('compliance')}
                className={`border-b-2 -mb-px py-3 px-3 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'compliance'
                    ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-300'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Compliance</span>
              </button>

              <button
                type="button"
                id="tab-new-asset-cloc"
                onClick={() => setActiveTab('cloc')}
                className={`border-b-2 -mb-px py-3 px-3 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'cloc'
                    ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-300'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>Ownership &amp; Commissioning</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Validation Error Banner */}
        {validationError && (
          <div className="shrink-0 bg-red-50/90 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900/70 px-5 sm:px-6 py-2.5 flex items-center gap-2 text-xs font-medium text-red-800 dark:text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Form Shell with Scrollable Body + Sticky Footer */}
        <form onSubmit={(e) => handleCreate(e)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
            {/* TAB 1: ASSET DETAILS */}
            {activeTab === 'info' && (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Asset Identification &amp; Location
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Define the equipment tag, premise, location, and engineering discipline.
                    </p>
                  </div>
                  <button
                    type="button"
                    id="btn-auto-code-generate"
                    onClick={handleRegenerateCode}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Generate a standard Estates CAFM asset code"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Auto Code</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Asset Code */}
                  <div>
                    <label htmlFor="input-new-asset-code" className={`${LABEL_CLASS} mb-1.5`}>
                      Asset Code / Tag <span className="text-red-600 dark:text-red-400">*</span>
                    </label>
                    <input
                      id="input-new-asset-code"
                      type="text"
                      value={assetCode}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      required
                      className={`${INPUT_CLASS} font-mono font-medium uppercase`}
                      placeholder="e.g. AST-MH-AHU-001"
                    />
                    {codeWarning && (
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">{codeWarning}</p>
                    )}
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="input-new-asset-status" className={`${LABEL_CLASS} mb-1.5`}>
                      Asset Status <span className="text-red-600 dark:text-red-400">*</span>
                    </label>
                    <select
                      id="input-new-asset-status"
                      value={assetStatus}
                      onChange={(e) => setAssetStatus(e.target.value as AssetStatus)}
                      className={SELECT_CLASS}
                    >
                      <option value="Active">Active</option>
                      <option value="Under Repair">Under Repair</option>
                      <option value="Decommissioned">Decommissioned</option>
                      <option value="Redundant">Redundant</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  {/* Quantity */}
                  <div>
                    <label htmlFor="input-new-asset-quantity" className={`${LABEL_CLASS} mb-1.5`}>
                      Asset Quantity
                    </label>
                    <input
                      id="input-new-asset-quantity"
                      type="number"
                      min="1"
                      value={assetQuantity}
                      onChange={(e) => setAssetQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>

                  {/* Description */}
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label htmlFor="input-new-asset-description" className={`${LABEL_CLASS} mb-1.5`}>
                      Asset Description <span className="text-red-600 dark:text-red-400">*</span>
                    </label>
                    <input
                      id="input-new-asset-description"
                      type="text"
                      value={assetDescription}
                      onChange={(e) => setAssetDescription(e.target.value)}
                      required
                      className={INPUT_CLASS}
                      placeholder="e.g. Main Boiler Circulation Pump 2 (Primary LTHW Heating)"
                    />
                  </div>

                  {/* Building */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor={isCustomBuilding ? 'input-new-asset-custom-building' : 'input-new-asset-building'}
                        className={LABEL_CLASS}
                      >
                        Building / Premise <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsCustomBuilding(!isCustomBuilding)}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {isCustomBuilding ? 'Choose from list' : '+ Custom'}
                      </button>
                    </div>

                    {isCustomBuilding ? (
                      <input
                        id="input-new-asset-custom-building"
                        type="text"
                        value={customBuildingText}
                        onChange={(e) => setCustomBuildingText(e.target.value)}
                        required
                        className={INPUT_CLASS}
                        placeholder="e.g. New Residential Block"
                        autoFocus
                      />
                    ) : (
                      <select
                        id="input-new-asset-building"
                        value={building}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setIsCustomBuilding(true);
                          } else {
                            setBuilding(e.target.value);
                          }
                        }}
                        required
                        className={SELECT_CLASS}
                      >
                        <option value="Unassigned">Unassigned (Awaiting allocation)</option>
                        {buildingOptions.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                        <option value="__custom__">+ Enter custom premise…</option>
                      </select>
                    )}
                  </div>

                  {/* Location */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="input-new-asset-location" className={LABEL_CLASS}>
                        Location / Room / Area <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      {availableLocationsForBuilding.length > 0 && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {availableLocationsForBuilding.length} known
                        </span>
                      )}
                    </div>
                    <input
                      id="input-new-asset-location"
                      type="text"
                      list="locations-datalist-new-asset"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      required
                      className={INPUT_CLASS}
                      placeholder="e.g. Basement Boiler Plant Room B-04"
                    />
                    <datalist id="locations-datalist-new-asset">
                      {availableLocationsForBuilding.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>

                  {/* Asset System */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor={isCustomSystem ? 'input-new-asset-custom-system' : 'input-new-asset-system'}
                        className={LABEL_CLASS}
                      >
                        Asset System / Discipline <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsCustomSystem(!isCustomSystem)}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {isCustomSystem ? 'Choose from list' : '+ Custom'}
                      </button>
                    </div>

                    {isCustomSystem ? (
                      <input
                        id="input-new-asset-custom-system"
                        type="text"
                        value={customSystemText}
                        onChange={(e) => setCustomSystemText(e.target.value)}
                        required
                        className={INPUT_CLASS}
                        placeholder="e.g. Renewables & Solar PV"
                        autoFocus
                      />
                    ) : (
                      <select
                        id="input-new-asset-system"
                        value={assetSystem}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setIsCustomSystem(true);
                          } else {
                            handleSystemChange(e.target.value);
                          }
                        }}
                        required
                        className={SELECT_CLASS}
                      >
                        {systemOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                        <option value="__custom__">+ Enter custom discipline…</option>
                      </select>
                    )}
                    {assetSystem && !isCustomSystem && (
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        <span className="font-medium text-slate-700 dark:text-slate-300">Covers:</span>{' '}
                        {getSystemCoverage(assetSystem)}
                      </p>
                    )}
                  </div>

                  {/* Asset Group */}
                  <div>
                    <label htmlFor="input-new-asset-group" className={`${LABEL_CLASS} mb-1.5`}>
                      Asset Group / Hierarchy Tag
                    </label>
                    <input
                      id="input-new-asset-group"
                      type="text"
                      value={assetGroup}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssetGroup(val);
                        if (val.toLowerCase().includes('parent') || val.toLowerCase().includes('header')) {
                          setIsVirtualParent(true);
                        }
                      }}
                      className={INPUT_CLASS}
                      placeholder="e.g. Physical Asset"
                    />
                  </div>

                  {/* Virtual Parent Checkbox */}
                  <div className="sm:col-span-2 flex items-start gap-2.5 pt-2 sm:pt-6">
                    <input
                      type="checkbox"
                      id="input-new-asset-virtual-parent"
                      checked={isVirtualParent}
                      onChange={(e) => setIsVirtualParent(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-blue-700 focus:ring-blue-600 cursor-pointer w-4 h-4"
                    />
                    <label
                      htmlFor="input-new-asset-virtual-parent"
                      className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer leading-snug"
                    >
                      <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                        Virtual parent category
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Use as a grouping header only and exclude from physical asset counts.
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PPM SCHEDULING */}
            {activeTab === 'ppm' && (
              <div className="space-y-5">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Planned Preventative Maintenance (PPM) Schedule
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure recurrence interval, first due date, assigned team, and work permits.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* PPM Frequency */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="input-new-asset-ppm-freq" className={LABEL_CLASS}>
                        PPM Frequency <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">SFG20 aligned</span>
                    </div>
                    <select
                      id="input-new-asset-ppm-freq"
                      value={ppmFrequency}
                      onChange={(e) => {
                        const f = e.target.value as PPMFrequency;
                        setPpmFrequency(f);
                        setNextDueDate(getInitialDueDate(f));
                      }}
                      className={SELECT_CLASS}
                    >
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Monthly">Monthly</option>
                      <option value="Bi-Monthly">Bi-Monthly (every 2 months)</option>
                      <option value="Quarterly">Quarterly (every 3 months)</option>
                      <option value="Semi-Annual">Semi-Annual (every 6 months)</option>
                      <option value="Annual">Annual (every 12 months)</option>
                      <option value="2-Year">2-Year interval</option>
                      <option value="3-Year">3-Year interval</option>
                      <option value="5-Year">5-Year interval</option>
                      <option value="None">None (reactive only)</option>
                    </select>

                    {/* SFG20 recommendation callout */}
                    {(() => {
                      const sfgRec = inferSFG20Frequency(assetDescription, assetSystem, assetGroup, sfg20Code, sfg20Tier);
                      const isMatches = ppmFrequency === sfgRec;
                      return (
                        <div className="mt-2 px-3 py-2 bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-lg text-xs flex items-center justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-400">
                            SFG20 standard:{' '}
                            <strong className="font-semibold text-slate-900 dark:text-slate-100">{sfgRec}</strong>
                          </span>
                          {!isMatches ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPpmFrequency(sfgRec);
                                setNextDueDate(getInitialDueDate(sfgRec));
                              }}
                              className="px-2 py-1 bg-blue-700 hover:bg-blue-800 text-white font-medium rounded-md text-[11px] transition-colors cursor-pointer shrink-0"
                            >
                              Apply
                            </button>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium text-[11px] flex items-center gap-1 shrink-0">
                              <Check className="w-3.5 h-3.5" /> Aligned
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Next Due Date */}
                  <div>
                    <label htmlFor="input-new-asset-next-due" className={`${LABEL_CLASS} mb-1.5`}>
                      First Maintenance Due Date <span className="text-red-600 dark:text-red-400">*</span>
                    </label>
                    <input
                      id="input-new-asset-next-due"
                      type="date"
                      value={nextDueDate}
                      onChange={(e) => setNextDueDate(e.target.value)}
                      required
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>

                  {/* Last Completed Date */}
                  <div>
                    <label htmlFor="input-new-asset-last-completed" className={`${LABEL_CLASS} mb-1.5`}>
                      Last Completed / Commission Date
                    </label>
                    <input
                      id="input-new-asset-last-completed"
                      type="date"
                      value={lastCompletedDate}
                      onChange={(e) => setLastCompletedDate(e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>

                  {/* Estimated Labour Hours */}
                  <div>
                    <label htmlFor="input-new-asset-estimated-hours" className={`${LABEL_CLASS} mb-1.5`}>
                      Estimated Labour Time (Hours)
                    </label>
                    <input
                      id="input-new-asset-estimated-hours"
                      type="number"
                      step="0.5"
                      min="0"
                      value={estimatedHours || ''}
                      onChange={(e) => setEstimatedHours(parseFloat(e.target.value) || undefined)}
                      placeholder="e.g. 1.5"
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>

                  {/* Assigned Contractor / Technician */}
                  <div>
                    <label htmlFor="input-new-asset-assigned-to" className={`${LABEL_CLASS} mb-1.5`}>
                      Assigned Team / Contractor
                    </label>
                    <input
                      id="input-new-asset-assigned-to"
                      type="text"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="e.g. In-House Estates or PTS Lifts"
                    />
                  </div>

                  {/* Permit to Work */}
                  <div>
                    <label htmlFor="input-new-asset-permit" className={`${LABEL_CLASS} mb-1.5`}>
                      Permit-to-Work Required
                    </label>
                    <select
                      id="input-new-asset-permit"
                      value={permitRequired}
                      onChange={(e) => setPermitRequired(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="None">None required</option>
                      <option value="Roof Permit (WAH)">Roof Permit (Working at Height)</option>
                      <option value="Hot Work">Hot Work Permit</option>
                      <option value="Confined Space">Confined Space Permit</option>
                      <option value="Electrical Isolation">Electrical Isolation (LOTO)</option>
                      <option value="Gas Isolation">Gas System Isolation</option>
                    </select>
                  </div>
                </div>

                {/* Quick Due Date Presets */}
                <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Quick Due Date Presets
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Tap to offset the first PPM date from today
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSetDateToday}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDateMonths(1)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +1 Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDateMonths(3)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +3 Months (Quarterly)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDateMonths(6)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +6 Months (Semi-Annual)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDateMonths(12)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +1 Year (Annual)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SFG20 & BSRIA COMPLIANCE */}
            {activeTab === 'compliance' && (
              <div className="space-y-5">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    SFG20 Compliance Tier &amp; BSRIA Risk Rating
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Set statutory obligations, SFG20 schedule mapping, and asset criticality score.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* SFG20 Tier */}
                  <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
                    <div>
                      <label htmlFor="input-new-asset-sfg-tier" className={`${LABEL_CLASS} mb-1.5`}>
                        SFG20 Compliance Tier <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <select
                        id="input-new-asset-sfg-tier"
                        value={sfg20Tier}
                        onChange={(e) => setSfg20Tier(e.target.value as SFG20Tier)}
                        className={SELECT_CLASS}
                      >
                        <option value="Statutory">Statutory (Legal requirement)</option>
                        <option value="Mandatory">Mandatory (Business critical)</option>
                        <option value="Discretionary">Discretionary (Good practice)</option>
                      </select>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
                      {sfg20Tier === 'Statutory' && (
                        <div className="flex items-start gap-2 text-red-800 dark:text-red-300">
                          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                          <span>
                            Legally mandated inspection under UK Law (LOLER, Gas Safety, BS 5839 Fire, ACOP L8 Legionella, BS 5266 Emergency Lighting).
                          </span>
                        </div>
                      )}
                      {sfg20Tier === 'Mandatory' && (
                        <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                          <span>
                            Critical to warranty, business continuity, and operational efficiency (AHU filters, chillers, booster pumps).
                          </span>
                        </div>
                      )}
                      {sfg20Tier === 'Discretionary' && (
                        <div className="flex items-start gap-2 text-blue-800 dark:text-blue-300">
                          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                          <span>
                            Good practice maintenance for longevity, aesthetics, and non-critical assets.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* SFG20 Schedule Code */}
                  <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
                    <div>
                      <label htmlFor="input-new-asset-sfg-code" className={`${LABEL_CLASS} mb-1.5`}>
                        SFG20 Schedule Code <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <select
                        id="input-new-asset-sfg-code"
                        value={sfg20Code}
                        onChange={(e) => setSfg20Code(e.target.value)}
                        className={SELECT_CLASS}
                      >
                        {SFG20_CODES.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.code} — {item.meaning}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Schedule</span>
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">{sfg20Code}</span>
                      </div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {getSFG20Meaning(sfg20Code)}
                      </p>
                    </div>
                  </div>

                  {/* BSRIA Risk */}
                  <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
                    <div>
                      <label htmlFor="input-new-asset-bsria-risk" className={`${LABEL_CLASS} mb-1.5`}>
                        BSRIA Criticality Risk <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <select
                        id="input-new-asset-bsria-risk"
                        value={bsriaRisk}
                        onChange={(e) => {
                          const r = e.target.value as BSRIARisk;
                          const scores: Record<BSRIARisk, number> = { Critical: 5, High: 4, Medium: 3, Low: 1 };
                          setBsriaRisk(r);
                          setBsriaScore(scores[r]);
                        }}
                        className={SELECT_CLASS}
                      >
                        <option value="Critical">Critical (Score 5 — Single point of failure)</option>
                        <option value="High">High (Score 4 — Significant impact)</option>
                        <option value="Medium">Medium (Score 3 — Moderate impact)</option>
                        <option value="Low">Low (Score 1–2 — Low impact)</option>
                      </select>
                    </div>

                    <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Matrix Score</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          Level {bsriaScore} / 5
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">
                        {bsriaRisk === 'Critical' && 'Catastrophic impact on site operation, occupant safety, or legal compliance.'}
                        {bsriaRisk === 'High' && 'Severe impact on building operation, occupant comfort, or utility infrastructure.'}
                        {bsriaRisk === 'Medium' && 'Moderate impact with available local backup or non-critical disruption.'}
                        {bsriaRisk === 'Low' && 'Low impact non-essential amenity or aesthetic asset.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: CLOC & COMMISSIONING */}
            {activeTab === 'cloc' && (
              <div className="space-y-5">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Clear Lines of Communication (CLOC) &amp; Commissioning
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Assign accountability lead, technical notes, and the initial commissioning record.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* CLOC Lead */}
                  <div>
                    <label htmlFor="input-new-asset-cloc-owner" className={`${LABEL_CLASS} mb-1.5`}>
                      CLOC Lead / Responsible Person
                    </label>
                    <input
                      id="input-new-asset-cloc-owner"
                      type="text"
                      value={clocOwner}
                      onChange={(e) => setClocOwner(e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="e.g. Estates Compliance Lead"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      Direct point of contact responsible for statutory sign-off and contractor management.
                    </p>
                  </div>

                  {/* Maintenance / Equipment Notes */}
                  <div>
                    <label htmlFor="input-new-asset-notes" className={`${LABEL_CLASS} mb-1.5`}>
                      Asset Specifications &amp; Operational Notes
                    </label>
                    <textarea
                      id="input-new-asset-notes"
                      rows={3}
                      value={maintenanceNotes}
                      onChange={(e) => setMaintenanceNotes(e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="e.g. Model: Grundfos Magna3 40-120 F. Serial: GR-98214-02. Isolator adjacent."
                    />
                  </div>
                </div>

                {/* Commissioning Handover Checkbox Box */}
                <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="chk-add-commissioning-log"
                      checked={addCommissioningLog}
                      onChange={(e) => setAddCommissioningLog(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-blue-700 focus:ring-blue-600 cursor-pointer w-4 h-4"
                    />
                    <label
                      htmlFor="chk-add-commissioning-log"
                      className="text-xs cursor-pointer leading-snug"
                    >
                      <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                        Create initial commissioning / baseline maintenance log entry
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Logs an opening inspection record certifying the equipment was verified operational upon registration.
                      </span>
                    </label>
                  </div>

                  {addCommissioningLog && (
                    <div className="pl-6.5">
                      <input
                        id="input-new-asset-comm-notes"
                        type="text"
                        value={commissioningNotes}
                        onChange={(e) => setCommissioningNotes(e.target.value)}
                        className={INPUT_CLASS}
                        placeholder="Commissioning notes…"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btn-cancel-new-asset"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                id="btn-create-add-another-asset"
                onClick={() => handleCreate(undefined, { addAnother: true })}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                title="Save this asset and reset form for another entry"
              >
                Create &amp; Add Another
              </button>

              <button
                type="button"
                id="btn-create-qr-asset"
                onClick={() => handleCreate(undefined, { openQR: true })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/80 rounded-lg transition-colors cursor-pointer"
                title="Create asset and immediately open QR code sticker sheet for physical tagging"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Create &amp; Print QR Tag</span>
              </button>

              <button
                type="submit"
                id="btn-submit-create-asset"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Create &amp; Register Asset</span>
              </button>
            </div>
          </footer>
        </form>

      </SlideOverDrawer>

      {/* Reusable Confirmation Dialog for Asset Registration */}
      <ConfirmationDialog<AssetItem>
        isOpen={Boolean(pendingConfirmation)}
        title="Confirm Asset Registration"
        subtitle="Verify specifications and confirm registration into CAFM database."
        targetLabel={pendingConfirmation ? `${pendingConfirmation.asset.assetCode} - ${pendingConfirmation.asset.assetDescription}` : ''}
        entityType="asset"
        originalData={null}
        newData={pendingConfirmation?.asset || null}
        onConfirm={handleFinalConfirmAndMerge}
        onCancel={() => setPendingConfirmation(null)}
        confirmLabel="Confirm & Register into Database"
        cancelLabel="Review & Edit"
      />
    </>
  );
};
