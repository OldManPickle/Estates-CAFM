import React, { useState, useEffect } from 'react';
import { AssetItem, SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus, MaintenanceLogEntry } from '../types';
import { STANDARD_ASSET_SYSTEMS, toNaturalLanguageSystem, getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { SFG20_CODES, getSFG20Meaning, getSFG20Code, inferSFG20Frequency } from '../utils/sfg20Codes';
import { calculateDefaultNextDueDate } from '../utils/dateUtils';
import { ConfirmationDialog } from './ConfirmationDialog';
import { 
  X, 
  Calendar, 
  Clock, 
  ShieldAlert, 
  User, 
  CheckCircle2, 
  Maximize2, 
  Minimize2, 
  Building, 
  MapPin, 
  Wrench, 
  Tag, 
  AlertTriangle,
  Check,
  Plus,
  QrCode,
  Sparkles,
  RefreshCw,
  Layers,
  FileCheck2,
  FileText
} from 'lucide-react';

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
  const [costCentre, setCostCentre] = useState<string>('EST-GEN-2026');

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
      costCentre: costCentre.trim() || 'EST-GEN-2026',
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
    <div 
      id="new-asset-window-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/75 dark:bg-slate-950/85 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-asset-window-title"
    >
      <div 
        id="new-asset-window"
        className={`bg-white dark:bg-slate-900 rounded-lg shadow-2xl border-2 border-slate-300 dark:border-slate-700 w-full overflow-hidden flex flex-col transition-all duration-200 ${
          isMaximized 
            ? 'fixed inset-2 sm:inset-4 max-w-none h-[calc(100vh-1rem)] sm:h-[calc(100vh-2rem)]' 
            : 'max-w-4xl max-h-[90vh] my-auto'
        }`}
      >
        
        {/* Window Title Bar - Bold CAFM Header */}
        <div className="bg-blue-900 dark:bg-blue-950 text-white px-4 sm:px-6 py-3.5 flex items-start justify-between gap-3 border-b-2 border-blue-950 dark:border-slate-800 shrink-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2 rounded bg-emerald-700 text-white shrink-0 font-bold mt-0.5 shadow-xs">
              <Plus className="w-5 h-5 stroke-[3]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  New CAFM Asset Window
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded font-black bg-blue-950 text-cyan-200 border border-blue-800 uppercase">
                  {assetCode || 'GC-NEW-ASSET'}
                </span>
                <span className="text-[10px] bg-emerald-900/80 text-emerald-200 border border-emerald-700 px-2 py-0.5 rounded font-black uppercase">
                  CREATION MODE
                </span>
              </div>
              <h2 id="new-asset-window-title" className="text-sm sm:text-base font-black tracking-tight text-white uppercase break-words leading-tight">
                {assetDescription || 'Register New Estate Infrastructure Asset'}
              </h2>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              id="new-asset-window-maximize-btn"
              onClick={() => setIsMaximized(!isMaximized)}
              className="text-slate-300 hover:text-white p-1.5 rounded hover:bg-blue-800 transition-colors"
              title={isMaximized ? "Restore Window Size" : "Maximize Window Size"}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              id="new-asset-window-close-btn"
              onClick={onClose}
              className="text-slate-300 hover:text-white p-1.5 rounded hover:bg-blue-800 transition-colors"
              title="Cancel and Close Window"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Toolbar */}
        <div className="bg-slate-100 dark:bg-slate-800/80 border-b-2 border-slate-200 dark:border-slate-700 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 overflow-x-auto shrink-0 select-none no-scrollbar">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              id="tab-new-asset-info"
              onClick={() => setActiveTab('info')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'info'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span>1. Asset Info &amp; CAFM</span>
            </button>

            <button
              type="button"
              id="tab-new-asset-ppm"
              onClick={() => setActiveTab('ppm')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'ppm'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>2. PPM Scheduling</span>
            </button>

            <button
              type="button"
              id="tab-new-asset-compliance"
              onClick={() => setActiveTab('compliance')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'compliance'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>3. SFG20 &amp; BSRIA</span>
            </button>

            <button
              type="button"
              id="tab-new-asset-cloc"
              onClick={() => setActiveTab('cloc')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'cloc'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>4. CLOC &amp; Commissioning</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase shrink-0 whitespace-nowrap">
            <span>Building: <strong className="text-slate-800 dark:text-slate-200">{isCustomBuilding ? customBuildingText || 'Custom' : building}</strong></span>
            <span>•</span>
            <span>System: <strong className="text-slate-800 dark:text-slate-200">{isCustomSystem ? customSystemText || 'Custom' : assetSystem}</strong></span>
          </div>
        </div>

        {/* Validation Error Banner */}
        {validationError && (
          <div className="bg-red-50 dark:bg-red-950/60 border-b-2 border-red-200 dark:border-red-800/70 px-6 py-2.5 flex items-center gap-2 text-xs font-bold text-red-800 dark:text-red-200 animate-fadeIn shrink-0">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Modal Form Body */}
        <form onSubmit={(e) => handleCreate(e)} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs text-slate-700 dark:text-slate-300">
          
          {/* TAB 1: ASSET INFO & CAFM */}
          {activeTab === 'info' && (
            <div className="space-y-5 animate-fadeIn">
              
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-2 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    Asset Identification &amp; CAFM Master Details
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                    Define equipment tag, premise, location, and functional grouping
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-auto-code-generate"
                  onClick={handleRegenerateCode}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded uppercase transition-colors cursor-pointer"
                  title="Generate a standard Estates CAFM asset code prefix"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Auto Code</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* Asset Code */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Code / Tag *
                  </label>
                  <div className="relative">
                    <input
                      id="input-new-asset-code"
                      type="text"
                      value={assetCode}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                      placeholder="E.G. GC-LH-AHU-001"
                    />
                  </div>
                  {codeWarning && (
                    <p className="text-[10px] text-amber-600 dark:text-amber-400 font-bold mt-1">{codeWarning}</p>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Status *
                  </label>
                  <select
                    id="input-new-asset-status"
                    value={assetStatus}
                    onChange={(e) => setAssetStatus(e.target.value as AssetStatus)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                  >
                    <option value="Active">ACTIVE</option>
                    <option value="Under Repair">UNDER REPAIR</option>
                    <option value="Decommissioned">DECOMMISSIONED</option>
                    <option value="Redundant">REDUNDANT</option>
                    <option value="Inactive">INACTIVE</option>
                  </select>
                </div>

                {/* Quantity */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Quantity
                  </label>
                  <input
                    id="input-new-asset-quantity"
                    type="number"
                    min="1"
                    value={assetQuantity}
                    onChange={(e) => setAssetQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Description */}
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Description *
                  </label>
                  <input
                    id="input-new-asset-description"
                    type="text"
                    value={assetDescription}
                    onChange={(e) => setAssetDescription(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. MAIN BOILER CIRCULATION PUMP 2 (PRIMARY LTHW HEATING)"
                  />
                </div>

                {/* Building */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      Building / Premise *
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCustomBuilding(!isCustomBuilding)}
                      className="text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline uppercase cursor-pointer"
                    >
                      {isCustomBuilding ? '← List' : '+ Custom'}
                    </button>
                  </div>

                  {isCustomBuilding ? (
                    <input
                      id="input-new-asset-custom-building"
                      type="text"
                      value={customBuildingText}
                      onChange={(e) => setCustomBuildingText(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                      placeholder="E.G. NEW RESIDENTIAL BLOCK"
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
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="Unassigned">UNASSIGNED (AWAITING ALLOCATION)</option>
                      {buildingOptions.map((b) => (
                        <option key={b} value={b}>
                          {b.toUpperCase()}
                        </option>
                      ))}
                      <option value="__custom__">+ ENTER CUSTOM PREMISE...</option>
                    </select>
                  )}
                </div>

                {/* Location */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      Location / Room / Area *
                    </label>
                    {availableLocationsForBuilding.length > 0 && (
                      <span className="text-[10px] text-blue-700 dark:text-blue-400 font-bold">
                        {availableLocationsForBuilding.length} in premise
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
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. BASEMENT BOILER PLANT ROOM B-04"
                  />
                  <datalist id="locations-datalist-new-asset">
                    {availableLocationsForBuilding.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>

                {/* Asset System */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      Asset System / Discipline *
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCustomSystem(!isCustomSystem)}
                      className="text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline uppercase cursor-pointer"
                    >
                      {isCustomSystem ? '← List' : '+ Custom'}
                    </button>
                  </div>

                  {isCustomSystem ? (
                    <input
                      id="input-new-asset-custom-system"
                      type="text"
                      value={customSystemText}
                      onChange={(e) => setCustomSystemText(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-semibold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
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
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-semibold focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      {systemOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                      <option value="__custom__">+ Enter Custom Discipline...</option>
                    </select>
                  )}
                  {assetSystem && !isCustomSystem && (
                    <div className="mt-1 px-2.5 py-1 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-600 dark:text-slate-400">
                      <span className="font-bold text-slate-700 dark:text-slate-300">Covers: </span>
                      <span>{getSystemCoverage(assetSystem)}</span>
                    </div>
                  )}
                </div>

                {/* Asset Group */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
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
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. PHYSICAL ASSET"
                  />
                </div>

                {/* Cost Centre */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Cost Centre
                  </label>
                  <input
                    id="input-new-asset-cost-centre"
                    type="text"
                    value={costCentre}
                    onChange={(e) => setCostCentre(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. EST-GEN-2026"
                  />
                </div>

                {/* Virtual Parent Checkbox */}
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="input-new-asset-virtual-parent"
                    checked={isVirtualParent}
                    onChange={(e) => setIsVirtualParent(e.target.checked)}
                    className="rounded border-2 border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-purple-700 focus:ring-purple-600 cursor-pointer w-4 h-4"
                  />
                  <label htmlFor="input-new-asset-virtual-parent" className="text-xs font-black uppercase tracking-wider text-purple-900 dark:text-purple-300 cursor-pointer">
                    Virtual Parent Category (Exclude from physical load)
                  </label>
                </div>

              </div>
            </div>
          )}

          {/* TAB 2: PPM SCHEDULING */}
          {activeTab === 'ppm' && (
            <div className="space-y-5 animate-fadeIn">
              
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Planned Preventative Maintenance (PPM) Scheduling
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                  Set recurrence intervals, initial due date, and labour estimations
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* PPM Frequency */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      PPM Frequency Interval *
                    </label>
                    <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase">SFG20 Aligned</span>
                  </div>
                  <select
                    id="input-new-asset-ppm-freq"
                    value={ppmFrequency}
                    onChange={(e) => {
                      const f = e.target.value as PPMFrequency;
                      setPpmFrequency(f);
                      setNextDueDate(getInitialDueDate(f));
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                  >
                    <option value="Daily">DAILY</option>
                    <option value="Weekly">WEEKLY</option>
                    <option value="Monthly">MONTHLY</option>
                    <option value="Bi-Monthly">BI-MONTHLY (EVERY 2 MONTHS)</option>
                    <option value="Quarterly">QUARTERLY (EVERY 3 MONTHS)</option>
                    <option value="Semi-Annual">SEMI-ANNUAL (EVERY 6 MONTHS)</option>
                    <option value="Annual">ANNUAL (EVERY 12 MONTHS)</option>
                    <option value="2-Year">2-YEAR INTERVAL</option>
                    <option value="3-Year">3-YEAR INTERVAL</option>
                    <option value="5-Year">5-YEAR INTERVAL</option>
                    <option value="None">NONE (REACTIVE ONLY)</option>
                  </select>

                  {/* SFG20 recommendation callout */}
                  {(() => {
                    const sfgRec = inferSFG20Frequency(assetDescription, assetSystem, assetGroup, sfg20Code, sfg20Tier);
                    const isMatches = ppmFrequency === sfgRec;
                    return (
                      <div className="mt-1.5 p-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded text-[10px] flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400 font-bold">
                          SFG20 Standard: <strong className="text-blue-900 dark:text-blue-300">{sfgRec.toUpperCase()}</strong>
                        </span>
                        {!isMatches ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPpmFrequency(sfgRec);
                              setNextDueDate(getInitialDueDate(sfgRec));
                            }}
                            className="px-2 py-0.5 bg-blue-700 hover:bg-blue-800 text-white font-black rounded text-[9px] uppercase transition cursor-pointer"
                          >
                            Apply SFG20
                          </button>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400 font-black text-[9px] uppercase flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> Aligned
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Next Due Date */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    First Maintenance Due Date *
                  </label>
                  <input
                    id="input-new-asset-next-due"
                    type="date"
                    value={nextDueDate}
                    onChange={(e) => setNextDueDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Last Completed Date */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Last Completed / Commission Date
                  </label>
                  <input
                    id="input-new-asset-last-completed"
                    type="date"
                    value={lastCompletedDate}
                    onChange={(e) => setLastCompletedDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Estimated Labour Hours */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Estimated Labour Time (Hours)
                  </label>
                  <input
                    id="input-new-asset-estimated-hours"
                    type="number"
                    step="0.5"
                    min="0"
                    value={estimatedHours || ''}
                    onChange={(e) => setEstimatedHours(parseFloat(e.target.value) || undefined)}
                    placeholder="E.G. 1.5"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Assigned Contractor / Technician */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Assigned Maintenance Team / Contractor
                  </label>
                  <input
                    id="input-new-asset-assigned-to"
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. IN-HOUSE ESTATES / PTS LIFTS"
                  />
                </div>

                {/* Permit to Work */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Permit-to-Work Required
                  </label>
                  <select
                    id="input-new-asset-permit"
                    value={permitRequired}
                    onChange={(e) => setPermitRequired(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                  >
                    <option value="None">NONE REQUIRED</option>
                    <option value="Roof Permit (WAH)">ROOF PERMIT (WORKING AT HEIGHT)</option>
                    <option value="Hot Work">HOT WORK PERMIT</option>
                    <option value="Confined Space">CONFINED SPACE PERMIT</option>
                    <option value="Electrical Isolation">ELECTRICAL ISOLATION (LOTO)</option>
                    <option value="Gas Isolation">GAS SYSTEM ISOLATION</option>
                  </select>
                </div>

              </div>

              {/* PLR Quick Presets Box */}
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-200 dark:border-emerald-800/70 rounded-lg space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase text-emerald-950 dark:text-emerald-200 tracking-wider">
                    PLR Path of Least Resistance: Quick Due Date Presets
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={handleSetDateToday}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors cursor-pointer"
                  >
                    Set to Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDateMonths(1)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors cursor-pointer"
                  >
                    +1 Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDateMonths(3)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors cursor-pointer"
                  >
                    +3 Months (Quarterly)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDateMonths(6)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors cursor-pointer"
                  >
                    +6 Months (Semi-Annual)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDateMonths(12)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors cursor-pointer"
                  >
                    +1 Year (Annual)
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: SFG20 & BSRIA COMPLIANCE */}
          {activeTab === 'compliance' && (
            <div className="space-y-5 animate-fadeIn">
              
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                  SFG20 Compliance Tier &amp; BSRIA Risk Framework
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                  Statutory obligations, health &amp; safety mandates, and criticality scoring
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                
                {/* SFG20 Tier */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg space-y-3">
                  <div>
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      SFG20 Compliance Tier *
                    </label>
                    <select
                      id="input-new-asset-sfg-tier"
                      value={sfg20Tier}
                      onChange={(e) => setSfg20Tier(e.target.value as SFG20Tier)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="Statutory">STATUTORY (RED - LEGAL REQUIREMENT)</option>
                      <option value="Mandatory">MANDATORY (ORANGE - BUSINESS CRITICAL)</option>
                      <option value="Discretionary">DISCRETIONARY (BLUE - GOOD PRACTICE)</option>
                    </select>
                  </div>

                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded border border-slate-200 dark:border-slate-700">
                    {sfg20Tier === 'Statutory' && (
                      <span className="text-red-900 dark:text-red-300 font-bold">
                        🚨 Statutory: Legally mandated inspection under UK Law (LOLER, Gas Safety, BS 5839 Fire, ACOP L8 Legionella, BS 5266 Emergency Lighting).
                      </span>
                    )}
                    {sfg20Tier === 'Mandatory' && (
                      <span className="text-orange-900 dark:text-orange-300 font-bold">
                        ⚠️ Mandatory: Critical to warranty, business continuity, and operational efficiency (AHU Filters, Chillers, Booster Pumps).
                      </span>
                    )}
                    {sfg20Tier === 'Discretionary' && (
                      <span className="text-blue-900 dark:text-blue-300 font-bold">
                        ℹ️ Discretionary: Good practice maintenance for longevity, aesthetics, and non-critical assets.
                      </span>
                    )}
                  </div>
                </div>

                {/* SFG20 Schedule Code & Discipline */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg space-y-3">
                  <div>
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      SFG20 Schedule Code &amp; Discipline *
                    </label>
                    <select
                      id="input-new-asset-sfg-code"
                      value={sfg20Code}
                      onChange={(e) => setSfg20Code(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      {SFG20_CODES.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.code} — {item.meaning}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-500 dark:text-slate-400 uppercase text-[10px]">Active Schedule:</span>
                      <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 rounded font-mono font-black text-xs">
                        {sfg20Code}
                      </span>
                    </div>
                    <p className="text-slate-900 dark:text-slate-100 font-bold">
                      {getSFG20Meaning(sfg20Code)}
                    </p>
                  </div>
                </div>

                {/* BSRIA Risk */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg space-y-3">
                  <div>
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      BSRIA Criticality Risk Rating *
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
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="Critical">CRITICAL (SCORE 5 - SINGLE POINT OF FAILURE)</option>
                      <option value="High">HIGH (SCORE 4 - SIGNIFICANT OPERATIONAL IMPACT)</option>
                      <option value="Medium">MEDIUM (SCORE 3 - MODERATE IMPACT)</option>
                      <option value="Low">LOW (SCORE 1-2 - LOW IMPACT)</option>
                    </select>
                  </div>

                  <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-500 dark:text-slate-400 uppercase text-[10px]">Matrix Score:</span>
                      <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded font-mono font-black text-xs">
                        Level {bsriaScore} / 5
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">
                      {bsriaRisk === 'Critical' && 'Catastrophic impact on college operation, residence safety, or legal non-compliance.'}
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
            <div className="space-y-5 animate-fadeIn">
              
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Clear Lines of Communication (CLOC) &amp; Commissioning
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                  Assign accountability lead and log initial commissioning record
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* CLOC Lead */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    CLOC Lead / Responsible Person
                  </label>
                  <input
                    id="input-new-asset-cloc-owner"
                    type="text"
                    value={clocOwner}
                    onChange={(e) => setClocOwner(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. ESTATES COMPLIANCE LEAD"
                  />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-1">
                    Direct point of contact responsible for statutory sign-off and contractor management.
                  </p>
                </div>

                {/* Maintenance / Equipment Notes */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Specifications &amp; Operational Notes
                  </label>
                  <textarea
                    id="input-new-asset-notes"
                    rows={3}
                    value={maintenanceNotes}
                    onChange={(e) => setMaintenanceNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. Model: Grundfos Magna3 40-120 F. Serial: GR-98214-02. Rated flow: 12 m3/h. Isolator adjacent."
                  />
                </div>

              </div>

              {/* Commissioning Handover Checkbox Box */}
              <div className="p-4 bg-blue-50 dark:bg-blue-950/40 border-2 border-blue-200 dark:border-blue-800/70 rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="chk-add-commissioning-log"
                    checked={addCommissioningLog}
                    onChange={(e) => setAddCommissioningLog(e.target.checked)}
                    className="rounded border-2 border-blue-400 dark:border-blue-600 dark:bg-slate-800 text-blue-800 focus:ring-blue-700 cursor-pointer w-4 h-4"
                  />
                  <label htmlFor="chk-add-commissioning-log" className="text-xs font-black uppercase tracking-wider text-blue-950 dark:text-blue-200 cursor-pointer">
                    Create Initial Commissioning / Baseline Maintenance Log Entry
                  </label>
                </div>

                {addCommissioningLog && (
                  <div className="pt-2 pl-6 space-y-2">
                    <p className="text-[11px] text-blue-800 dark:text-blue-300 font-medium">
                      Logs an opening inspection record certifying that the equipment was verified operational and entered into CAFM register.
                    </p>
                    <input
                      id="input-new-asset-comm-notes"
                      type="text"
                      value={commissioningNotes}
                      onChange={(e) => setCommissioningNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-blue-200 dark:border-blue-800 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                      placeholder="Commissioning notes..."
                    />
                  </div>
                )}
              </div>

            </div>
          )}

          {/* Bottom Action Buttons Toolbar */}
          <div className="pt-4 border-t-2 border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btn-cancel-new-asset"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition-colors uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                id="btn-create-add-another-asset"
                onClick={() => handleCreate(undefined, { addAnother: true })}
                className="px-4 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-blue-950 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-2 border-slate-300 dark:border-slate-600 rounded-lg transition-colors uppercase tracking-wider cursor-pointer"
                title="Save this asset and reset form for another asset"
              >
                Create &amp; Add Another
              </button>

              <button
                type="button"
                id="btn-create-qr-asset"
                onClick={() => handleCreate(undefined, { openQR: true })}
                className="px-4 py-2 text-xs font-black text-blue-950 dark:text-cyan-200 bg-cyan-100 dark:bg-cyan-950/60 hover:bg-cyan-200 dark:hover:bg-cyan-900/70 border-2 border-cyan-300 dark:border-cyan-700 hover:border-cyan-400 dark:hover:border-cyan-600 rounded-lg transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Create asset and immediately open QR code sticker sheet for physical tagging"
              >
                <QrCode className="w-4 h-4 text-blue-900 dark:text-cyan-300" />
                <span>Create &amp; Print QR Tag</span>
              </button>

              <button
                type="submit"
                id="btn-submit-create-asset"
                className="px-5 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Create &amp; Register Asset</span>
              </button>
            </div>
          </div>

        </form>

      </div>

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
    </div>
  );
};
