import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AssetItem, SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus, MaintenanceLogEntry, ContractorSupplier, CalloutRecord } from '../types';
import { STANDARD_ASSET_SYSTEMS, toNaturalLanguageSystem, getSystemCoverage, isUnassignedBuilding } from '../utils/assetSystems';
import { SFG20_CODES, getSFG20Meaning, getSFG20Code, formatSFG20Label, inferSFG20Frequency, getSFG20FrequencyExplanation } from '../utils/sfg20Codes';
import { ConfirmationDialog } from './ConfirmationDialog';
import { findMatchingContractor, doesAssetMatchContractor } from '../utils/storage';
import { getCalloutsForAsset } from '../utils/calloutAssetLink';
import { isInHouseCallout } from '../utils/calloutStorage';
import { 
  X, 
  Calendar, 
  Clock, 
  ShieldAlert, 
  User, 
  CheckCircle2, 
  Maximize2, 
  Minimize2, 
  Layers, 
  Building, 
  MapPin, 
  Wrench, 
  Tag, 
  FileText, 
  AlertTriangle,
  Flame,
  Check,
  History,
  Plus,
  Trash2,
  ClipboardList,
  CalendarCheck2,
  AlertCircle,
  FileCheck2,
  QrCode,
  Copy,
  Building2,
  PhoneCall,
  Phone,
  Eye,
  Edit3,
  Package,
  ShieldCheck
} from 'lucide-react';

export type AssetEditTab = 'details' | 'ppm' | 'compliance' | 'cloc' | 'logs';

interface AssetEditWindowModalProps {
  asset: AssetItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedAsset: AssetItem) => void;
  onDelete?: (id: string) => void;
  availableBuildings?: string[];
  availableSystems?: string[];
  onOpenQRSticker?: (asset: AssetItem) => void;
  onOpenPassport?: (asset: AssetItem) => void;
  onCloneAsset?: (asset: AssetItem) => void;
  contractors?: ContractorSupplier[];
  existingAssets?: AssetItem[];
  callouts?: CalloutRecord[];
  initialTab?: AssetEditTab;
  highlightedCalloutId?: string | null;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenUpdateCallout?: (callout: CalloutRecord) => void;
  onLogNewCallout?: (asset: AssetItem) => void;
}

const DEFAULT_EMPTY_ASSET: AssetItem = {
  id: '',
  assetCode: '',
  assetDescription: '',
  building: '',
  location: '',
  assetSystem: 'General Estate Equipment',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Discretionary',
  bsriaRisk: 'Medium',
  ppmFrequency: 'Quarterly',
  assignedTo: 'In-House Maintenance',
  permitRequired: 'None',
  estimatedHours: 1,
};

export const AssetEditWindowModal: React.FC<AssetEditWindowModalProps> = ({
  asset,
  isOpen,
  onClose,
  onSave,
  onDelete,
  availableBuildings = [],
  availableSystems = [],
  onOpenQRSticker,
  onOpenPassport,
  onCloneAsset,
  contractors = [],
  existingAssets = [],
  callouts = [],
  initialTab = 'details',
  highlightedCalloutId = null,
  onOpenCalloutDetail,
  onOpenUpdateCallout,
  onLogNewCallout,
}) => {
  const [formData, setFormData] = useState<AssetItem>(() => asset ? { ...asset } : { ...DEFAULT_EMPTY_ASSET });
  const [activeTab, setActiveTab] = useState<AssetEditTab>(initialTab);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'callouts' | 'ppm'>('all');
  const [isMaximized, setIsMaximized] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [isCustomBuilding, setIsCustomBuilding] = useState<boolean>(false);
  const [isCustomSystem, setIsCustomSystem] = useState<boolean>(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);
  const highlightedCalloutRef = useRef<HTMLDivElement | null>(null);

  // New Maintenance Log Entry Draft State
  const [newLogDate, setNewLogDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [newLogNotes, setNewLogNotes] = useState<string>('');
  const [newLogPerformedBy, setNewLogPerformedBy] = useState<string>('');
  const [newLogWO, setNewLogWO] = useState<string>('');
  const [newLogCondition, setNewLogCondition] = useState<string>('Satisfactory / Pass');
  const [syncLastCompletedDate, setSyncLastCompletedDate] = useState<boolean>(true);
  const [logValidationErr, setLogValidationErr] = useState<string>('');

  useEffect(() => {
    if (asset) {
      setFormData({
        ...asset,
        assetSystem: toNaturalLanguageSystem(asset.assetSystem),
      });
      setActiveTab(initialTab || 'details');
      setHistoryFilter('all');
      setSaveSuccess(false);
      setShowDeleteConfirm(false);
      setDeletingLogId(null);
      setIsCustomBuilding(false);
      setIsCustomSystem(false);
      setNewLogDate(new Date().toISOString().split('T')[0]);
      setNewLogNotes('');
      setNewLogPerformedBy(asset.assignedTo || '');
      setNewLogWO('');
      setNewLogCondition('Satisfactory / Pass');
      setSyncLastCompletedDate(true);
      setLogValidationErr('');
    }
  }, [asset, initialTab]);

  useEffect(() => {
    if (isOpen && activeTab === 'logs' && highlightedCalloutId && highlightedCalloutRef.current) {
      const timer = setTimeout(() => {
        highlightedCalloutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, activeTab, highlightedCalloutId]);

  const handleChange = (field: keyof AssetItem, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Quick Date Helpers for Path of Least Resistance (PLR) operational efficiency
  const setQuickDate = (monthsToAdd: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsToAdd);
    const dateStr = d.toISOString().split('T')[0];
    handleChange('nextDueDate', dateStr);
  };

  const handleSetToday = () => {
    const today = new Date().toISOString().split('T')[0];
    handleChange('nextDueDate', today);
  };

  // Add a new Maintenance Log Entry to the asset
  const handleAddLogEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogNotes.trim()) {
      setLogValidationErr('Please enter maintenance notes or description of work performed.');
      return;
    }
    if (!newLogDate) {
      setLogValidationErr('Please select a completion date.');
      return;
    }

    setLogValidationErr('');

    const newEntry: MaintenanceLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      completedDate: newLogDate,
      notes: newLogNotes.trim(),
      performedBy: newLogPerformedBy.trim() || formData.assignedTo || 'In-House Estates',
      workOrderNumber: newLogWO.trim() || undefined,
      conditionFound: newLogCondition || 'Satisfactory / Pass',
      createdAt: new Date().toISOString(),
    };

    const currentLogs = formData.maintenanceLogs || [];
    const updatedLogs = [newEntry, ...currentLogs];

    setFormData((prev) => ({
      ...prev,
      maintenanceLogs: updatedLogs,
      ...(syncLastCompletedDate ? { lastCompletedDate: newLogDate } : {}),
    }));

    // Reset draft fields
    setNewLogNotes('');
    setNewLogWO('');
  };

  // Remove a maintenance log entry
  const handleDeleteLogEntry = (logId: string) => {
    setFormData((prev) => ({
      ...prev,
      maintenanceLogs: (prev.maintenanceLogs || []).filter((l) => l.id !== logId),
    }));
    setDeletingLogId(null);
  };

  // Quick helper to sync an existing log date to the asset's Last Completed Date
  const handleSyncExistingLogDate = (dateStr: string) => {
    handleChange('lastCompletedDate', dateStr);
  };



  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setIsConfirmModalOpen(true);
  };

  const executeCommitSave = () => {
    setIsConfirmModalOpen(false);
    onSave({
      ...formData,
      assetSystem: toNaturalLanguageSystem(formData.assetSystem),
      updatedAt: new Date().toISOString(),
    });
    setSaveSuccess(true);
    setTimeout(() => {
      onClose();
    }, 400);
  };

  const handleExecuteDelete = () => {
    if (onDelete) {
      onDelete(formData.id);
      onClose();
    }
  };

  const buildingOptions = useMemo(() => {
    const set = new Set<string>();
    for (const b of availableBuildings) {
      if (b && !isUnassignedBuilding(b)) set.add(b.trim());
    }
    for (const a of existingAssets) {
      if (a.building && !isUnassignedBuilding(a.building)) set.add(a.building.trim());
    }
    if (formData.building && !isUnassignedBuilding(formData.building)) {
      set.add(formData.building.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [availableBuildings, existingAssets, formData.building]);

  // Auto-populate locations based on selected building
  const availableLocationsForBuilding = useMemo(() => {
    if (!existingAssets || existingAssets.length === 0) return [];
    const activeBldg = (formData.building || '').trim().toLowerCase();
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
  }, [existingAssets, formData.building]);

  // Combined Natural Language System Presets
  const systemOptions = Array.from(new Set([
    ...STANDARD_ASSET_SYSTEMS,
    ...availableSystems.map(toNaturalLanguageSystem),
    toNaturalLanguageSystem(formData.assetSystem)
  ].filter(Boolean))).sort();

  const assetCallouts = useMemo(() => {
    return getCalloutsForAsset(
      { id: formData.id, assetCode: formData.assetCode },
      callouts,
      existingAssets
    );
  }, [callouts, formData.id, formData.assetCode, existingAssets]);

  const openCalloutsCount = useMemo(
    () => assetCallouts.filter((c) => c.status === 'active' || c.status === 'ongoing').length,
    [assetCallouts]
  );

  const logCount = formData.maintenanceLogs?.length || 0;
  const totalAuditCount = logCount + assetCallouts.length;

  const unifiedAuditTimeline = useMemo(() => {
    type AuditTimelineItem =
      | { kind: 'ppm'; sortTime: number; log: MaintenanceLogEntry; index: number }
      | { kind: 'callout'; sortTime: number; callout: CalloutRecord };

    const items: AuditTimelineItem[] = [];

    if (historyFilter === 'all' || historyFilter === 'ppm') {
      (formData.maintenanceLogs || []).forEach((log, index) => {
        const ts = new Date(log.createdAt || log.completedDate || 0).getTime();
        items.push({
          kind: 'ppm',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          log,
          index,
        });
      });
    }

    if (historyFilter === 'all' || historyFilter === 'callouts') {
      assetCallouts.forEach((callout) => {
        const ts = new Date(callout.calloutDateTime || callout.updatedAt || callout.createdAt || 0).getTime();
        items.push({
          kind: 'callout',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          callout,
        });
      });
    }

    return items.sort((a, b) => b.sortTime - a.sortTime);
  }, [formData.maintenanceLogs, assetCallouts, historyFilter]);

  const todayStr = new Date().toISOString().split('T')[0];
  const in30DaysStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const isAssetOverdue = Boolean(formData.nextDueDate && formData.nextDueDate < todayStr);
  const isAssetDueSoon = Boolean(formData.nextDueDate && formData.nextDueDate >= todayStr && formData.nextDueDate <= in30DaysStr);

  if (!isOpen || !asset) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div 
        className={`bg-white dark:bg-slate-900 rounded-lg shadow-2xl border-2 border-slate-300 dark:border-slate-700 w-full overflow-hidden flex flex-col transition-all duration-200 ${
          isMaximized 
            ? 'fixed inset-2 sm:inset-4 max-w-none h-[calc(100vh-1rem)] sm:h-[calc(100vh-2rem)]' 
            : 'max-w-4xl max-h-[90vh] my-auto'
        }`}
      >
        
        {/* Window Title Bar - Bold CAFM Header */}
        <div className="bg-blue-900 dark:bg-blue-950 text-white px-4 sm:px-6 py-3.5 flex items-start justify-between gap-3 border-b-2 border-blue-950 dark:border-slate-800 shrink-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2 rounded bg-blue-800 text-white shrink-0 font-bold mt-0.5">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-blue-300">
                  Asset Info &amp; PPM Editor
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded font-black bg-blue-950 text-blue-200 border border-blue-800 uppercase">
                  {formData.assetCode || 'NEW ASSET'}
                </span>
                {formData.isVirtualParent && (
                  <span className="text-[10px] bg-purple-900 text-purple-200 border border-purple-700 px-2 py-0.5 rounded font-black uppercase">
                    Virtual Parent
                  </span>
                )}
                {isAssetOverdue && (
                  <span className="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded uppercase border border-red-400 flex items-center gap-1 shadow-2xs">
                    <AlertTriangle className="w-3 h-3 text-white shrink-0" />
                    <span>OVERDUE PPM</span>
                  </span>
                )}
                {isAssetDueSoon && (
                  <span className="text-[10px] bg-yellow-400 text-yellow-950 font-black px-2 py-0.5 rounded uppercase border border-yellow-500 flex items-center gap-1 shadow-2xs">
                    <Clock className="w-3 h-3 text-yellow-950 shrink-0" />
                    <span>DUE IN &le;30 DAYS</span>
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-black tracking-tight text-white uppercase break-words leading-tight">
                {formData.assetDescription || 'Unnamed Asset'}
              </h2>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              id="btn-export-single-asset-pdf"
              onClick={async () => {
                const { generateSingleAssetPdf } = await import('../utils/pdfGenerator');
                generateSingleAssetPdf(formData);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-blue-900 dark:text-blue-100 bg-blue-100 dark:bg-blue-800/80 hover:bg-white dark:hover:bg-blue-700 rounded transition-colors uppercase tracking-wider"
              title="Export Asset Compliance Passport & Audit PDF"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-blue-800 dark:text-blue-200" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="text-slate-300 hover:text-white p-1.5 rounded hover:bg-blue-800 transition-colors"
              title={isMaximized ? "Restore Window" : "Maximize Window"}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-300 hover:text-white p-1.5 rounded hover:bg-blue-800 transition-colors"
              title="Close Window"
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
              onClick={() => setActiveTab('details')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'details'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span>1. Asset Info &amp; CAFM</span>
            </button>

            <button
              type="button"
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
              onClick={() => setActiveTab('cloc')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'cloc'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>4. CLOC &amp; Permits</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'logs'
                  ? 'bg-blue-900 dark:bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>5. Maintenance Log</span>
              {totalAuditCount > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black shrink-0 ${
                  activeTab === 'logs' ? 'bg-blue-700 dark:bg-blue-500 text-white' : 'bg-blue-200 dark:bg-blue-900/70 text-blue-900 dark:text-blue-200'
                }`}>
                  {totalAuditCount}
                </span>
              )}
              {openCalloutsCount > 0 && (
                <span
                  className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                  title={`${openCalloutsCount} active or ongoing callout${openCalloutsCount === 1 ? '' : 's'}`}
                />
              )}
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase shrink-0 whitespace-nowrap">
            <span>Building: <strong className="text-slate-800 dark:text-slate-200">{formData.building}</strong></span>
            <span>•</span>
            <span>Tier: <strong className="text-slate-800 dark:text-slate-200">{formData.sfg20Tier}</strong></span>
          </div>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs text-slate-700 dark:text-slate-300">
          
          {/* TAB 1: ASSET DETAILS & CAFM */}
          {activeTab === 'details' && (
            <div className="space-y-5 animate-fadeIn">
              
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Asset Identification &amp; CAFM Metadata
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                  Core equipment specifications &amp; migrated legacy system fields
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* Asset Code */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Code / Tag *
                  </label>
                  <input
                    type="text"
                    value={formData.assetCode}
                    onChange={(e) => handleChange('assetCode', e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. AHU-01"
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Status *
                  </label>
                  <select
                    value={formData.assetStatus}
                    onChange={(e) => handleChange('assetStatus', e.target.value as AssetStatus)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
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
                    type="number"
                    min="1"
                    value={formData.assetQuantity || 1}
                    onChange={(e) => handleChange('assetQuantity', parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Description */}
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Description *
                  </label>
                  <input
                    type="text"
                    value={formData.assetDescription}
                    onChange={(e) => handleChange('assetDescription', e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. MAIN BUILDING AIR HANDLING UNIT 1 SUPPLY & EXTRACT"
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
                      {isCustomBuilding ? '← Choose from List' : '+ Custom Premise'}
                    </button>
                  </div>

                  {isCustomBuilding ? (
                    <input
                      type="text"
                      value={formData.building}
                      onChange={(e) => handleChange('building', e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                      placeholder="E.G. NEW RESIDENTIAL BLOCK"
                      autoFocus
                    />
                  ) : (
                    <select
                      id="asset-building-select"
                      value={!formData.building || formData.building.trim().toLowerCase() === 'unassigned' ? 'Unassigned' : formData.building}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomBuilding(true);
                        } else {
                          handleChange('building', e.target.value);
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
                    type="text"
                    list="locations-datalist-edit-asset"
                    value={formData.location}
                    onChange={(e) => handleChange('location', e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. ROOF PLANT ROOM"
                  />
                  <datalist id="locations-datalist-edit-asset">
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
                      {isCustomSystem ? '← Choose from List' : '+ Custom Discipline'}
                    </button>
                  </div>

                  {isCustomSystem ? (
                    <input
                      type="text"
                      value={formData.assetSystem}
                      onChange={(e) => handleChange('assetSystem', e.target.value)}
                      onBlur={(e) => handleChange('assetSystem', toNaturalLanguageSystem(e.target.value))}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-semibold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                      placeholder="e.g. Renewables & Solar PV"
                      autoFocus
                    />
                  ) : (
                    <select
                      id="asset-system-select"
                      value={formData.assetSystem}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomSystem(true);
                        } else {
                          handleChange('assetSystem', toNaturalLanguageSystem(e.target.value));
                        }
                      }}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-semibold focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="" disabled>Select an Asset System / Discipline</option>
                      {systemOptions.map((s) => (
                        <option key={s} value={s} title={`Covers: ${getSystemCoverage(s)}`}>
                          {s}
                        </option>
                      ))}
                      <option value="__custom__">+ Enter Custom Discipline...</option>
                    </select>
                  )}
                  {formData.assetSystem && (
                    <div className="mt-1 px-2.5 py-1 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-600 dark:text-slate-400">
                      <span className="font-bold text-slate-700 dark:text-slate-300">Covers: </span>
                      <span>{getSystemCoverage(formData.assetSystem)}</span>
                    </div>
                  )}
                </div>

                {/* Asset Group */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Asset Group / Hierarchy Tag
                  </label>
                  <input
                    type="text"
                    value={formData.assetGroup || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      handleChange('assetGroup', val);
                      if (val.toLowerCase().includes('parent') || val.toLowerCase().includes('group') || val.toLowerCase().includes('header')) {
                        handleChange('isVirtualParent', true);
                      }
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    placeholder="E.G. PHYSICAL ASSET, PARENT EYEBOLTS"
                  />
                </div>

                {/* Virtual Parent Checkbox */}
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="isVirtualParent"
                    checked={formData.isVirtualParent}
                    onChange={(e) => handleChange('isVirtualParent', e.target.checked)}
                    className="rounded border-2 border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-purple-700 focus:ring-purple-600 cursor-pointer w-4 h-4"
                  />
                  <label htmlFor="isVirtualParent" className="text-xs font-black uppercase tracking-wider text-purple-900 dark:text-purple-300 cursor-pointer">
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
                  Frequency intervals, forecast due dates, and PLR operational presets
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* PPM Frequency */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      PPM Frequency Interval *
                    </label>
                    <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase">SFG20 Standard</span>
                  </div>
                  <select
                    value={formData.ppmFrequency}
                    onChange={(e) => handleChange('ppmFrequency', e.target.value as PPMFrequency)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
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

                  {/* SFG20 Recommendation Badge */}
                  {(() => {
                    const sfgRec = inferSFG20Frequency(formData.assetDescription, formData.assetSystem, formData.assetGroup, formData.sfg20Code, formData.sfg20Tier);
                    const isMatches = formData.ppmFrequency === sfgRec;
                    return (
                      <div className="mt-1.5 p-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded text-[10px] flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400 font-bold">
                          SFG20 Guideline: <strong className="text-blue-900 dark:text-blue-300">{sfgRec.toUpperCase()}</strong>
                        </span>
                        {!isMatches ? (
                          <button
                            type="button"
                            onClick={() => handleChange('ppmFrequency', sfgRec)}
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
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      Next Due Date *
                    </label>
                    {isAssetOverdue && (
                      <span className="text-[10px] font-black text-red-700 dark:text-red-200 bg-red-100 dark:bg-red-900/60 border border-red-300 dark:border-red-700 px-1.5 py-0.2 rounded uppercase animate-pulse">
                        OVERDUE
                      </span>
                    )}
                    {isAssetDueSoon && (
                      <span className="text-[10px] font-black text-yellow-950 bg-yellow-300 border border-yellow-500 px-1.5 py-0.2 rounded uppercase">
                        DUE &le;30 DAYS
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    value={formData.nextDueDate || ''}
                    onChange={(e) => handleChange('nextDueDate', e.target.value)}
                    className={`w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none ${
                      isAssetOverdue 
                        ? 'border-red-400 dark:border-red-500/80 bg-red-50/30 dark:bg-red-950/30' 
                        : isAssetDueSoon 
                        ? 'border-yellow-400 dark:border-yellow-500/80 bg-yellow-50/30 dark:bg-yellow-950/30' 
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  />
                </div>

                {/* Last Completed Date */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Last Completed Date
                  </label>
                  <input
                    type="date"
                    value={formData.lastCompletedDate || ''}
                    onChange={(e) => handleChange('lastCompletedDate', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

                {/* Estimated Labour Hours */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Estimated Labour Time (Hours)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formData.estimatedHours || ''}
                    onChange={(e) => handleChange('estimatedHours', parseFloat(e.target.value) || undefined)}
                    placeholder="E.G. 2.5"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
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
                    onClick={handleSetToday}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors"
                  >
                    Set to Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(1)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors"
                  >
                    +1 Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(3)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors"
                  >
                    +3 Months (Quarterly)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(6)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors"
                  >
                    +6 Months (Semi-Annual)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDate(12)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-300 dark:border-emerald-700 rounded text-xs font-black uppercase transition-colors"
                  >
                    +1 Year (Annual)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleChange('nextDueDate', '');
                    }}
                    className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-800 dark:text-rose-200 border-2 border-rose-300 dark:border-rose-700 rounded text-xs font-black uppercase transition-colors"
                    title="Clear the next service date to remove this asset from the active PPM schedule"
                  >
                    Clear / Delete Schedule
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
                  Statutory obligations, health &amp; safety mandates, and risk criticality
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
                      value={formData.sfg20Tier}
                      onChange={(e) => handleChange('sfg20Tier', e.target.value as SFG20Tier)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    >
                      <option value="Statutory">STATUTORY (RED - LEGAL REQUIREMENT)</option>
                      <option value="Mandatory">MANDATORY (ORANGE - BUSINESS CRITICAL)</option>
                      <option value="Discretionary">DISCRETIONARY (BLUE - GOOD PRACTICE)</option>
                    </select>
                  </div>

                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/80 p-3 rounded border border-slate-200 dark:border-slate-700">
                    {formData.sfg20Tier === 'Statutory' && (
                      <span className="text-red-900 dark:text-red-300 font-bold">
                        🚨 Statutory: Legally mandated inspection under UK Law (LOLER, Gas Safety, BS 5839 Fire, ACOP L8 Legionella, BS 5266 Emergency Lighting).
                      </span>
                    )}
                    {formData.sfg20Tier === 'Mandatory' && (
                      <span className="text-orange-900 dark:text-orange-300 font-bold">
                        ⚠️ Mandatory: Critical to warranty, business continuity, and operational efficiency (AHU Filters, Chillers, Booster Pumps).
                      </span>
                    )}
                    {formData.sfg20Tier === 'Discretionary' && (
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
                      value={formData.sfg20Code || getSFG20Code(formData.assetSystem)}
                      onChange={(e) => handleChange('sfg20Code', e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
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
                        {formData.sfg20Code || getSFG20Code(formData.assetSystem)}
                      </span>
                    </div>
                    <p className="text-slate-900 dark:text-slate-100 font-bold">
                      {getSFG20Meaning(formData.sfg20Code || formData.assetSystem)}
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
                      value={formData.bsriaRisk}
                      onChange={(e) => {
                        const r = e.target.value as BSRIARisk;
                        const scores: Record<BSRIARisk, number> = { Critical: 5, High: 4, Medium: 3, Low: 1 };
                        handleChange('bsriaRisk', r);
                        handleChange('bsriaScore', scores[r]);
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    >
                      <option value="Critical">CRITICAL (SCORE 5 - SINGLE POINT OF FAILURE)</option>
                      <option value="High">HIGH (SCORE 4 - SIGNIFICANT OPERATIONAL IMPACT)</option>
                      <option value="Medium">MEDIUM (SCORE 3 - MODERATE IMPACT)</option>
                      <option value="Low">LOW (SCORE 1-2 - LOW IMPACT)</option>
                    </select>
                  </div>

                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900/80 p-3 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span>BSRIA Criticality Score:</span>
                    <span className="font-mono text-sm font-black text-blue-900 dark:text-blue-300">
                      {formData.bsriaScore || (formData.bsriaRisk === 'Critical' ? 5 : formData.bsriaRisk === 'High' ? 4 : formData.bsriaRisk === 'Medium' ? 3 : 1)} / 5
                    </span>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 4: CLOC OPERATIONAL OWNERSHIP & PERMITS */}
          {activeTab === 'cloc' && (
            <div className="space-y-5 animate-fadeIn">
              
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Operational Ownership &amp; Permitting (CLOC Framework)
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                  Clear Lines of Communication, contractor assignments, and Health &amp; Safety permits
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* Assigned Contractor / Technician */}
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                      Assigned Contractor / Supplier *
                    </label>
                    <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase">
                      Approved Network
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Contractor Select */}
                    <select
                      id="asset-contractor-select"
                      value={
                        findMatchingContractor(formData.assignedTo, contractors)?.companyName ||
                        (doesAssetMatchContractor(formData.assignedTo, 'In-House Estates')
                          ? 'In-House Estates'
                          : formData.assignedTo
                          ? '__CUSTOM__'
                          : '')
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__CUSTOM__') {
                          // Keep existing custom value or set empty
                          if (
                            doesAssetMatchContractor(formData.assignedTo, 'In-House Estates') ||
                            findMatchingContractor(formData.assignedTo, contractors)
                          ) {
                            handleChange('assignedTo', '');
                          }
                        } else {
                          handleChange('assignedTo', val);
                        }
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="">-- UNASSIGNED --</option>
                      <option value="In-House Estates">IN-HOUSE ESTATES TEAM</option>
                      <optgroup label="Approved Contractors &amp; Suppliers">
                        {contractors.map((c) => (
                          <option key={c.id} value={c.companyName}>
                            {c.companyName} [{c.tradeCategory}] ({c.status})
                          </option>
                        ))}
                      </optgroup>
                      <option value="__CUSTOM__">+ ENTER CUSTOM CONTRACTOR</option>
                    </select>

                    {/* Custom Contractor Input */}
                    <input
                      id="asset-contractor-custom-input"
                      type="text"
                      value={formData.assignedTo || ''}
                      onChange={(e) => handleChange('assignedTo', e.target.value)}
                      placeholder="Or specify custom vendor name..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                    />
                  </div>

                  {/* Matched Contractor Info Box */}
                  {(() => {
                    const matchedContractor = findMatchingContractor(formData.assignedTo, contractors);
                    if (!matchedContractor) return null;

                    const isSuspended = matchedContractor.status === 'Suspended';

                    return (
                      <div className={`p-3 rounded-lg border-2 space-y-2 text-xs transition-all ${
                        isSuspended 
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200' 
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                      }`}>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-blue-800 dark:text-blue-400" />
                            <span className="font-black text-slate-900 dark:text-white uppercase">
                              {matchedContractor.companyName}
                            </span>
                            <span className="px-1.5 py-0.2 rounded font-mono text-[10px] font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200">
                              {matchedContractor.accountNumber}
                            </span>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            matchedContractor.status === 'Active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                              : matchedContractor.status === 'Suspended'
                              ? 'bg-amber-200 dark:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-400 dark:border-amber-600 animate-pulse'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600'
                          }`}>
                            {matchedContractor.status}
                          </span>
                        </div>

                        {isSuspended && (
                          <div className="text-[11px] font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                            <span>Warning: This contractor is currently suspended from estate operations!</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-200/60 dark:border-slate-700/80">
                          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <User className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                            <span>Contact: <strong className="text-slate-900 dark:text-white">{matchedContractor.primaryContactName}</strong></span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                            <span>Office: <strong className="font-mono text-slate-900 dark:text-white">{matchedContractor.officePhone}</strong></span>
                          </div>
                        </div>

                        {/* 24/7 Out-of-Hours Line */}
                        <div className="p-2 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <PhoneCall className="w-3.5 h-3.5 text-red-600 dark:text-red-400 animate-pulse" />
                            <span className="text-[10px] font-black uppercase tracking-wider text-red-900 dark:text-red-200">
                              24/7 Emergency Hotline: <strong className="font-mono text-xs">{matchedContractor.emergencyPhone}</strong>
                            </span>
                          </div>
                          <a
                            href={`tel:${matchedContractor.emergencyPhone.replace(/\s+/g, '')}`}
                            className="px-2 py-0.5 bg-red-700 hover:bg-red-800 text-white rounded text-[10px] font-black uppercase shadow-2xs"
                          >
                            Call Line
                          </a>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Permit Required */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Health &amp; Safety Permit Requirement
                  </label>
                  <select
                    value={formData.permitRequired || 'None'}
                    onChange={(e) => handleChange('permitRequired', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  >
                    <option value="None">NONE REQUIRED</option>
                    <option value="Roof Permit (WAH)">ROOF PERMIT (WORKING AT HEIGHT)</option>
                    <option value="Hot Work">HOT WORK PERMIT</option>
                    <option value="Confined Space">CONFINED SPACE PERMIT</option>
                    <option value="Lift Motor Room Access">LIFT MOTOR ROOM ACCESS</option>
                    <option value="LV Switchroom Authorisation">LV SWITCHROOM AUTHORISATION</option>
                    <option value="Gas Permit">GAS WORK PERMIT</option>
                  </select>
                </div>

                {/* CLOC Owner */}
                <div>
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    CLOC Lead Officer
                  </label>
                  <input
                    type="text"
                    value={formData.clocOwner || ''}
                    onChange={(e) => handleChange('clocOwner', e.target.value)}
                    placeholder="E.G. ESTATES COMPLIANCE LEAD"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>

              </div>

              {/* Maintenance Notes & Statutory References */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Compliance Specifications, Task Protocol &amp; Statutory Notes
                </label>
                <textarea
                  rows={4}
                  value={formData.maintenanceNotes || ''}
                  onChange={(e) => handleChange('maintenanceNotes', e.target.value)}
                  placeholder="Reference statutory legislation (e.g. LOLER 1998 Regulation 9, BS 5839-1, ACOP L8), RAMS references, access keys, or task steps..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none leading-relaxed"
                />
              </div>

            </div>
          )}

          {/* TAB 5: MAINTENANCE LOG */}
          {activeTab === 'logs' && (
            <div className="space-y-6 animate-fadeIn">
              
              {/* Header */}
              <div className="border-b-2 border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                    <History className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    Asset Maintenance History &amp; Completion Log
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-0.5">
                    Full audit trail of completed PPMs, statutory inspections, and reactive contractor callouts
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
                    Total Audit Records: <strong className="text-slate-800 dark:text-slate-200">{totalAuditCount}</strong>
                  </span>
                  {assetCallouts.length > 0 && (
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded border ${
                      openCalloutsCount > 0
                        ? 'text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800'
                        : 'text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800'
                    }`}>
                      Callouts: <strong>{assetCallouts.length}</strong>
                      {openCalloutsCount > 0 ? ` (${openCalloutsCount} open)` : ''}
                    </span>
                  )}
                  {formData.lastCompletedDate && (
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-800">
                      Last Serviced: <strong>{formData.lastCompletedDate}</strong>
                    </span>
                  )}
                  {onLogNewCallout && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLogNewCallout(formData);
                      }}
                      className="px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PhoneCall className="w-3 h-3" />
                      <span>Log Callout</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Add New Maintenance Log Entry Card */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Record Completed Service / Maintenance Event
                  </span>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500">
                    Appended to Asset History
                  </span>
                </div>

                {logValidationErr && (
                  <div className="p-2.5 bg-red-50 dark:bg-red-950/50 border-2 border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 rounded text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
                    <span>{logValidationErr}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  
                  {/* Completion Date */}
                  <div>
                    <label className="block text-[10px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Completion Date *
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="date"
                        value={newLogDate}
                        onChange={(e) => setNewLogDate(e.target.value)}
                        required
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-slate-100 text-xs font-bold outline-none focus:border-blue-700 dark:focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setNewLogDate(new Date().toISOString().split('T')[0])}
                        className="px-2 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded text-[10px] font-bold uppercase shrink-0 transition-colors"
                        title="Set to today"
                      >
                        Today
                      </button>
                    </div>
                  </div>

                  {/* Performed By */}
                  <div>
                    <label className="block text-[10px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Technician / Contractor
                    </label>
                    <input
                      type="text"
                      value={newLogPerformedBy}
                      onChange={(e) => setNewLogPerformedBy(e.target.value)}
                      placeholder={formData.assignedTo || "e.g. In-House Mechanical Team"}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-slate-100 text-xs font-bold uppercase outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>

                  {/* Condition / Outcome */}
                  <div>
                    <label className="block text-[10px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Condition / Status
                    </label>
                    <select
                      value={newLogCondition}
                      onChange={(e) => setNewLogCondition(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-slate-100 text-xs font-bold uppercase outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    >
                      <option value="Satisfactory / Pass">SATISFACTORY / PASS</option>
                      <option value="Statutory Certified">STATUTORY CERTIFIED</option>
                      <option value="Defect Remediated">DEFECT REMEDIATED</option>
                      <option value="Advisory / Monitored">ADVISORY / MONITORED</option>
                      <option value="Requires Follow-up">REQUIRES FOLLOW-UP</option>
                    </select>
                  </div>

                  {/* Work Order / Reference */}
                  <div>
                    <label className="block text-[10px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Work Order / Cert Ref
                    </label>
                    <input
                      type="text"
                      value={newLogWO}
                      onChange={(e) => setNewLogWO(e.target.value)}
                      placeholder="e.g. WO-2026-904"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-slate-100 text-xs font-mono font-bold uppercase outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>

                </div>

                {/* Notes Input */}
                <div>
                  <label className="block text-[10px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Maintenance Notes &amp; Observations *
                  </label>
                  <textarea
                    rows={2}
                    value={newLogNotes}
                    onChange={(e) => setNewLogNotes(e.target.value)}
                    placeholder="Enter details of work carried out, parts replaced, statutory test figures (e.g. pressure, temperature, insulation resistance), or technician notes..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-slate-100 text-xs font-medium outline-none focus:border-blue-700 dark:focus:border-blue-500 leading-relaxed"
                  />
                </div>

                {/* Bottom Action Row */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-700">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncLastCompletedDate}
                      onChange={(e) => setSyncLastCompletedDate(e.target.checked)}
                      className="rounded border-2 border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-blue-700 focus:ring-blue-600 w-4 h-4 cursor-pointer"
                    />
                    <span>Update Asset&apos;s &apos;Last Completed Date&apos; to match this entry ({newLogDate})</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAddLogEntry}
                    className="px-4 py-2 bg-blue-900 dark:bg-blue-700 hover:bg-blue-950 dark:hover:bg-blue-600 text-white rounded text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Log Entry</span>
                  </button>
                </div>

              </div>

              {/* Unified Audit Trail: Reactive Callouts + Historical PPM / Service Entries */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <ClipboardList className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    Maintenance &amp; Callout Audit Trail ({unifiedAuditTimeline.length})
                  </h4>

                  <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setHistoryFilter('all')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        historyFilter === 'all'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All ({totalAuditCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilter('callouts')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                        historyFilter === 'callouts'
                          ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <PhoneCall className="w-3 h-3" />
                      <span>Callouts ({assetCallouts.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilter('ppm')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        historyFilter === 'ppm'
                          ? 'bg-white dark:bg-slate-900 text-blue-800 dark:text-blue-300 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      PPM &amp; Service ({logCount})
                    </button>
                  </div>
                </div>

                {unifiedAuditTimeline.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-lg text-slate-500 dark:text-slate-400 space-y-2">
                    <History className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {historyFilter === 'callouts'
                        ? 'No Reactive Callouts Logged For This Asset'
                        : historyFilter === 'ppm'
                        ? 'No PPM / Service Logs Recorded Yet'
                        : 'No Maintenance Logs or Callouts Recorded Yet'}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-md mx-auto">
                      {historyFilter === 'callouts'
                        ? 'Any reactive contractor callouts raised against this asset will appear here automatically as a full lifecycle audit trail.'
                        : 'Use the form above to add completed PPM tasks, statutory inspection certs, or log a reactive contractor callout.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {unifiedAuditTimeline.map((entry) => {
                      if (entry.kind === 'callout') {
                        const callout = entry.callout;
                        const isHighlighted = Boolean(highlightedCalloutId && highlightedCalloutId === callout.id);
                        const calloutDate = new Date(callout.calloutDateTime);
                        const statusStyles =
                          callout.status === 'active'
                            ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-800'
                            : callout.status === 'ongoing'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800'
                            : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800';
                        const priorityStyles =
                          callout.priority === 'Emergency'
                            ? 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-200 border-red-300 dark:border-red-800'
                            : callout.priority === 'Urgent'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600';

                        return (
                          <div
                            key={`callout-audit-${callout.id}`}
                            ref={isHighlighted ? highlightedCalloutRef : undefined}
                            className={`rounded-lg p-3.5 transition-all shadow-2xs space-y-2.5 border-2 ${
                              isHighlighted
                                ? 'bg-orange-50/70 dark:bg-orange-950/25 border-[#EA580C] dark:border-orange-500 ring-2 ring-orange-500/25'
                                : callout.status === 'active'
                                ? 'bg-rose-50/35 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/70'
                                : callout.status === 'ongoing'
                                ? 'bg-amber-50/35 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/70'
                                : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {/* Callout Audit Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/80 pb-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800">
                                  <PhoneCall className="w-3 h-3" />
                                  Reactive Callout
                                </span>

                                <span className="font-mono text-xs font-black text-blue-950 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                                  {callout.referenceNumber}
                                </span>

                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${statusStyles}`}>
                                  {callout.status === 'active' ? 'Active Dispatched' : callout.status === 'ongoing' ? 'Ongoing Defect' : 'Closed & Resolved'}
                                </span>

                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${priorityStyles}`}>
                                  {callout.priority}
                                </span>

                                {isHighlighted && (
                                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[#EA580C] text-white">
                                    Selected Callout
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {onOpenCalloutDetail && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenCalloutDetail(callout)}
                                    className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded inline-flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Full Slip</span>
                                  </button>
                                )}
                                {onOpenUpdateCallout && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenUpdateCallout(callout)}
                                    className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded inline-flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    <span>Update</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Callout Metadata & Defect */}
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  Dispatched:{' '}
                                  <strong className="font-mono text-slate-800 dark:text-slate-200">
                                    {calloutDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}{' '}
                                    {calloutDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                  </strong>
                                </span>
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <Building2 className="w-3 h-3 text-slate-400" />
                                  {isInHouseCallout(callout) ? 'Assigned Team:' : 'Contractor:'}{' '}
                                  <strong className="text-slate-800 dark:text-slate-200">
                                    {callout.contractorName}
                                    {isInHouseCallout(callout) && callout.assignedEngineerName
                                      ? ` (${callout.assignedEngineerName})`
                                      : ''}
                                  </strong>
                                </span>
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <User className="w-3 h-3 text-slate-400" />
                                  Logged by:{' '}
                                  <strong className="text-slate-800 dark:text-slate-200">{callout.loggedBy}</strong>
                                </span>
                              </div>

                              <div className="text-xs text-slate-800 dark:text-slate-200 font-medium leading-relaxed bg-slate-50/90 dark:bg-slate-900/70 p-2.5 rounded border border-slate-200/80 dark:border-slate-700/80">
                                <span className="font-black uppercase text-[10px] tracking-wider text-rose-700 dark:text-rose-400 mr-1.5">
                                  Fault Reported:
                                </span>
                                {callout.defectDescription}
                              </div>

                              {/* Lifecycle Audit Steps */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                                <div className="p-2.5 rounded bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1">
                                  <div className="font-black uppercase text-[10px] tracking-wider text-blue-800 dark:text-blue-300 flex items-center gap-1">
                                    <Wrench className="w-3 h-3" />
                                    <span>Site Attendance &amp; Diagnostic</span>
                                  </div>
                                  {callout.contractorAttended ? (
                                    <>
                                      <p className="text-slate-700 dark:text-slate-300">
                                        Engineer: <strong>{callout.attendingEngineerName || 'Contractor Engineer'}</strong>
                                        {callout.attendedDateTime && (
                                          <span className="text-slate-400 font-mono ml-1.5">
                                            ({new Date(callout.attendedDateTime).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })})
                                          </span>
                                        )}
                                      </p>
                                      {callout.engineerNotes && (
                                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                                          {callout.engineerNotes}
                                        </p>
                                      )}
                                    </>
                                  ) : (
                                    <p className="text-slate-500 dark:text-slate-400 italic">
                                      Awaiting contractor attendance on site.
                                    </p>
                                  )}
                                </div>

                                {callout.status === 'closed' ? (
                                  <div className="p-2.5 rounded bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 space-y-1">
                                    <div className="font-black uppercase text-[10px] tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                                      <ShieldCheck className="w-3 h-3" />
                                      <span>Resolution &amp; Sign-Off</span>
                                    </div>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Signed off by: <strong>{callout.signedOffBy || 'Estates Staff'}</strong>
                                      {callout.resolvedDateTime && (
                                        <span className="text-slate-500 dark:text-slate-400 font-mono ml-1.5">
                                          ({new Date(callout.resolvedDateTime).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })})
                                        </span>
                                      )}
                                    </p>
                                    {callout.resolutionNotes && (
                                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                                        {callout.resolutionNotes}
                                      </p>
                                    )}
                                  </div>
                                ) : callout.status === 'ongoing' ? (
                                  <div className="p-2.5 rounded bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 space-y-1">
                                    <div className="font-black uppercase text-[10px] tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1">
                                      <Package className="w-3 h-3" />
                                      <span>Ongoing Follow-Up &amp; Parts</span>
                                    </div>
                                    {callout.unresolvedReason && (
                                      <p className="text-slate-700 dark:text-slate-200">
                                        <strong>Reason:</strong> {callout.unresolvedReason}
                                      </p>
                                    )}
                                    {callout.partsRequired && (
                                      <p className="text-amber-900 dark:text-amber-200">
                                        <strong>Parts:</strong> {callout.partsRequired}
                                      </p>
                                    )}
                                    {callout.temporaryMitigations && (
                                      <p className="text-slate-600 dark:text-slate-300">
                                        <strong>Mitigation:</strong> {callout.temporaryMitigations}
                                      </p>
                                    )}
                                    {callout.nextScheduledVisit && (
                                      <p className="text-blue-700 dark:text-blue-300 font-semibold">
                                        Return ETA: {new Date(callout.nextScheduledVisit).toLocaleDateString('en-GB')}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <div className="p-2.5 rounded bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-800/70 space-y-1">
                                    <div className="font-black uppercase text-[10px] tracking-wider text-blue-800 dark:text-blue-300 flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      <span>Dispatch Status</span>
                                    </div>
                                    <p className="text-slate-700 dark:text-slate-300">
                                      Dispatched to <strong>{callout.contractorName}</strong> under <strong>{callout.priority}</strong> SLA.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const { log, index } = entry;
                      const isCurrentLastCompleted = formData.lastCompletedDate === log.completedDate;
                      
                      let badgeColor = 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600';
                      if (log.conditionFound?.toLowerCase().includes('pass') || log.conditionFound?.toLowerCase().includes('satisfactory')) {
                        badgeColor = 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700';
                      } else if (log.conditionFound?.toLowerCase().includes('cert')) {
                        badgeColor = 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 border-blue-300 dark:border-blue-700';
                      } else if (log.conditionFound?.toLowerCase().includes('remediat') || log.conditionFound?.toLowerCase().includes('repair')) {
                        badgeColor = 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-900 dark:text-cyan-200 border-cyan-300 dark:border-cyan-700';
                      } else if (log.conditionFound?.toLowerCase().includes('follow') || log.conditionFound?.toLowerCase().includes('advis')) {
                        badgeColor = 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700';
                      }

                      return (
                        <div 
                          key={log.id || index}
                          className="bg-white dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg p-3.5 transition-all shadow-2xs space-y-2.5"
                        >
                          {/* Log Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/80 pb-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                                <CalendarCheck2 className="w-3 h-3" />
                                PPM / Service Log
                              </span>

                              <span className="font-mono text-xs font-black text-blue-950 dark:text-blue-200 flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                                <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                                {log.completedDate}
                              </span>

                              {log.conditionFound && (
                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${badgeColor}`}>
                                  {log.conditionFound}
                                </span>
                              )}

                              {log.workOrderNumber && (
                                <span className="font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                                  Ref: {log.workOrderNumber}
                                </span>
                              )}

                              {isCurrentLastCompleted && (
                                <span className="text-[10px] font-black uppercase text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  Current Last Completed
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {!isCurrentLastCompleted && (
                                <button
                                  type="button"
                                  onClick={() => handleSyncExistingLogDate(log.completedDate)}
                                  className="text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 hover:underline uppercase cursor-pointer"
                                  title="Set this date as the asset's Last Completed Date"
                                >
                                  Set as Last Completed
                                </button>
                              )}

                              {deletingLogId === log.id ? (
                                <div className="flex items-center gap-1 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded animate-fadeIn">
                                  <span className="text-[10px] font-bold text-red-800 dark:text-red-200 uppercase">Remove?</span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLogEntry(log.id)}
                                    className="text-[10px] font-black text-white bg-red-600 hover:bg-red-700 px-1.5 py-0.5 rounded uppercase cursor-pointer"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingLogId(null)}
                                    className="text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-1 py-0.5 uppercase cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setDeletingLogId(log.id)}
                                  className="text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 p-1 rounded transition-colors cursor-pointer"
                                  title="Delete log entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Performed By & Notes */}
                          <div className="space-y-1">
                            {log.performedBy && (
                              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1">
                                <User className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                                <span>Technician: <strong className="text-slate-700 dark:text-slate-200">{log.performedBy}</strong></span>
                              </div>
                            )}
                            <div className="text-xs text-slate-800 dark:text-slate-200 font-medium leading-relaxed bg-slate-50/70 dark:bg-slate-900/70 p-2.5 rounded border border-slate-100 dark:border-slate-700/80 whitespace-pre-wrap">
                              {log.notes}
                            </div>
                          </div>

                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* Footer Actions Toolbar */}
          <div className="pt-4 border-t-2 border-slate-200 dark:border-slate-800 flex flex-col gap-3 shrink-0">
            
            {showDeleteConfirm ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 p-3.5 rounded-lg animate-fadeIn">
                <div className="flex items-center gap-2.5 text-red-900 dark:text-red-200 text-xs font-bold">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                  <div>
                    <span>Permanently delete asset <strong className="font-mono text-red-950 dark:text-red-100 font-black">{formData.assetCode}</strong> ({formData.assetDescription})?</span>
                    <p className="text-[11px] text-red-700 dark:text-red-300 font-medium mt-0.5">This will remove this asset and its maintenance logs from the register.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-2 border-slate-300 dark:border-slate-600 rounded-lg transition-colors uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id="confirm-delete-asset-btn"
                    onClick={handleExecuteDelete}
                    className="px-4 py-2 text-xs font-black text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Yes, Delete Asset</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
                <div className="flex items-center gap-2 flex-wrap">
                  {onDelete && (
                    <button
                      type="button"
                      id="btn-delete-asset-open"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="px-3.5 py-2 text-xs font-bold text-red-600 dark:text-red-300 hover:text-red-800 dark:hover:text-red-200 hover:bg-red-50 dark:hover:bg-red-950/50 border-2 border-red-200 dark:border-red-800/70 hover:border-red-300 dark:hover:border-red-700 rounded-lg transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Asset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    id="btn-footer-export-single-pdf"
                    onClick={async () => {
                      const { generateSingleAssetPdf } = await import('../utils/pdfGenerator');
                      generateSingleAssetPdf(formData);
                    }}
                    className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500 rounded-lg transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    title="Export Asset Compliance Passport & Audit PDF"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                    <span>PDF Audit</span>
                  </button>

                  {onOpenQRSticker && (
                    <button
                      type="button"
                      id="btn-footer-qr-sticker"
                      onClick={() => onOpenQRSticker(formData)}
                      className="px-3.5 py-2 text-xs font-bold text-blue-900 dark:text-cyan-200 bg-cyan-50 dark:bg-cyan-950/60 hover:bg-cyan-100 dark:hover:bg-cyan-900/70 border-2 border-cyan-300 dark:border-cyan-700 hover:border-cyan-400 dark:hover:border-cyan-600 rounded-lg transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      title="Generate & Print QR Code Sticker for Physical Tagging"
                    >
                      <QrCode className="w-3.5 h-3.5 text-blue-900 dark:text-cyan-300" />
                      <span>QR Sticker Tag</span>
                    </button>
                  )}

                  {onCloneAsset && (
                    <button
                      type="button"
                      id="btn-footer-clone-asset"
                      onClick={() => onCloneAsset(formData)}
                      className="px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 dark:hover:bg-emerald-900/70 border-2 border-emerald-400 dark:border-emerald-700 hover:border-emerald-500 dark:hover:border-emerald-600 rounded-lg transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      title="Duplicate & clone this asset into a new record"
                    >
                      <Copy className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-300" />
                      <span>Clone Asset</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition-colors uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    id="btn-save-asset-window"
                    className="px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
                  >
                    {saveSuccess ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-300" />
                        <span>Saved to Register!</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Save &amp; Update Asset</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

          </div>

        </form>

      </div>

      {/* Reusable Confirmation Dialog with Before/After Diff */}
      <ConfirmationDialog<AssetItem>
        isOpen={isConfirmModalOpen}
        title="Review & Confirm Asset Changes"
        subtitle="Please review the modified attributes before updating the register."
        targetLabel={`${formData.assetCode} - ${formData.assetDescription || 'Asset'}`}
        entityType="asset"
        originalData={asset}
        newData={{
          ...formData,
          assetSystem: toNaturalLanguageSystem(formData.assetSystem),
        }}
        onConfirm={executeCommitSave}
        onCancel={() => setIsConfirmModalOpen(false)}
        confirmLabel="YES, Apply Changes"
        cancelLabel="NO, Return to Editing"
      />
    </div>
  );
};

