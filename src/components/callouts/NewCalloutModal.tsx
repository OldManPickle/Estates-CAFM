import React, { useState } from 'react';
import { 
  X, 
  PhoneCall, 
  Wrench, 
  Building2, 
  MapPin, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Search,
  User,
  ShieldAlert
} from 'lucide-react';
import { AssetItem, ContractorSupplier, CalloutRecord, CalloutPriority } from '../../types';
import { generateNextCalloutReference } from '../../utils/calloutStorage';
import { findMatchingContractor } from '../../utils/storage';
import { getActiveCompanyId } from '../../utils/companyContext';

interface NewCalloutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (callout: CalloutRecord) => void;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  existingCallouts: CalloutRecord[];
  currentUser?: string | null;
  preselectedAssetId?: string;
}

export const NewCalloutModal: React.FC<NewCalloutModalProps> = ({
  isOpen,
  onClose,
  onSave,
  contractors,
  assets,
  existingCallouts,
  currentUser,
  preselectedAssetId,
}) => {
  if (!isOpen) return null;

  // Auto-generate reference number
  const initialRef = generateNextCalloutReference(existingCallouts);

  // Form State
  const [referenceNumber] = useState(initialRef);
  
  // Format current date-time for datetime-local input (YYYY-MM-DDTHH:mm)
  const nowStr = new Date().toISOString().slice(0, 16);
  const [calloutDateTime, setCalloutDateTime] = useState(nowStr);

  // Asset selection
  const [selectedAssetId, setSelectedAssetId] = useState<string>(preselectedAssetId || '');
  const [assetSearch, setAssetSearch] = useState<string>('');
  const [isAssetDropdownOpen, setIsAssetDropdownOpen] = useState<boolean>(false);

  // Contractor selection
  const [selectedContractorId, setSelectedContractorId] = useState<string>('');

  // Defect & Priority
  const [defectDescription, setDefectDescription] = useState<string>('');
  const [priority, setPriority] = useState<CalloutPriority>('Emergency');
  const [loggedBy, setLoggedBy] = useState<string>(currentUser || 'Estates Staff');

  // Error validation
  const [error, setError] = useState<string>('');

  // Selected asset object
  const selectedAsset = assets.find((a) => a.id === selectedAssetId);
  // Selected contractor object
  const selectedContractor = contractors.find((c) => c.id === selectedContractorId);

  // Filtered physical assets for dropdown
  const filteredAssets = assets
    .filter((a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned' && a.assetStatus !== 'Redundant')
    .filter((a) => {
      if (!assetSearch) return true;
      const q = assetSearch.toLowerCase();
      return (
        a.assetCode.toLowerCase().includes(q) ||
        a.assetDescription.toLowerCase().includes(q) ||
        a.building.toLowerCase().includes(q) ||
        (a.location || '').toLowerCase().includes(q) ||
        a.assetSystem.toLowerCase().includes(q)
      );
    })
    .slice(0, 8); // Limit search results

  // Auto-select linked contractor if asset already has an assigned contractor
  const handleSelectAsset = (asset: AssetItem) => {
    setSelectedAssetId(asset.id);
    setIsAssetDropdownOpen(false);
    setAssetSearch('');

    // If asset has assigned contractor, auto-match in contractor list
    if (asset.assignedTo) {
      const match = findMatchingContractor(asset.assignedTo, contractors);
      if (match) {
        setSelectedContractorId(match.id);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedAsset) {
      setError('Please select the equipment asset experiencing the defect.');
      return;
    }
    if (!selectedContractor) {
      setError('Please select the contractor being called out.');
      return;
    }
    if (!defectDescription.trim()) {
      setError('Please enter a description of the defect or reported fault.');
      return;
    }

    const newRecord: CalloutRecord = {
      id: referenceNumber,
      referenceNumber,
      calloutDateTime: new Date(calloutDateTime).toISOString(),
      contractorId: selectedContractor.id,
      contractorName: selectedContractor.companyName,
      contractorPhone: selectedContractor.emergencyPhone || selectedContractor.officePhone,
      tradeCategory: selectedContractor.tradeCategory,
      assetId: selectedAsset.id,
      assetCode: selectedAsset.assetCode,
      assetDescription: selectedAsset.assetDescription,
      building: selectedAsset.building,
      location: selectedAsset.location,
      assetSystem: selectedAsset.assetSystem,
      defectDescription: defectDescription.trim(),
      priority,
      contractorAttended: false,
      isResolved: false,
      status: 'active',
      loggedBy: loggedBy.trim() || 'Estates Staff',
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser || 'Estates Staff',
      orgId: getActiveCompanyId(),
    };

    onSave(newRecord);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden my-auto animate-scaleUp">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0 shadow-xs">
              <PhoneCall className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  Reactive Dispatch
                </span>
                <span className="text-xs font-mono font-bold text-amber-300">
                  {referenceNumber}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Log Maintenance Callout
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Callout Timing & Urgency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Date & Time Callout Made <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                <input
                  type="datetime-local"
                  value={calloutDateTime}
                  onChange={(e) => setCalloutDateTime(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Priority & Response SLA <span className="text-red-500">*</span>
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as CalloutPriority)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              >
                <option value="Emergency">Emergency (Immediate / 2-Hour Response)</option>
                <option value="Urgent">Urgent (Within 24 Hours)</option>
                <option value="Routine">Routine (Within 3 Working Days)</option>
              </select>
            </div>
          </div>

          {/* Section 2: Asset Selection */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Target Equipment Asset <span className="text-red-500">*</span>
              </label>
              {selectedAsset && (
                <button
                  type="button"
                  onClick={() => setSelectedAssetId('')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Change Asset
                </button>
              )}
            </div>

            {selectedAsset ? (
              <div className="bg-white dark:bg-slate-800 p-3 rounded-lg border border-blue-200 dark:border-blue-900 flex items-start justify-between gap-3 shadow-2xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                      {selectedAsset.assetCode}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {selectedAsset.assetDescription}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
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
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                  Selected
                </span>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={assetSearch}
                    onChange={(e) => {
                      setAssetSearch(e.target.value);
                      setIsAssetDropdownOpen(true);
                    }}
                    onFocus={() => setIsAssetDropdownOpen(true)}
                    placeholder="Search equipment by code, description, or room..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>

                {isAssetDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-20 divide-y divide-slate-100 dark:divide-slate-700">
                    {filteredAssets.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500 text-center">
                        No equipment matching "{assetSearch}"
                      </div>
                    ) : (
                      filteredAssets.map((asset) => (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => handleSelectAsset(asset)}
                          className="w-full p-2.5 text-left hover:bg-blue-50 dark:hover:bg-slate-700/60 transition flex items-center justify-between cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-[11px] text-blue-600 dark:text-blue-400">
                                {asset.assetCode}
                              </span>
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {asset.assetDescription}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {asset.building} • {asset.location}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded">
                            {asset.assetSystem.slice(0, 15)}...
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 3: Contractor Selection */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <label className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 mb-2">
              <PhoneCall className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Contractor Called Out <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedContractorId}
              onChange={(e) => setSelectedContractorId(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value="">-- Choose Contractor From Directory --</option>
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} ({c.tradeCategory}) — Tel: {c.emergencyPhone || c.officePhone}
                </option>
              ))}
            </select>

            {selectedContractor && (
              <div className="mt-2.5 p-2.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 rounded-lg flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-blue-950 dark:text-blue-200">
                    Emergency Contact: {selectedContractor.emergencyPhone || selectedContractor.officePhone}
                  </span>
                  <p className="text-[11px] text-blue-800 dark:text-blue-300">
                    Contact Lead: {selectedContractor.primaryContactName || 'Helpdesk'} • SLA: {selectedContractor.slaLevel || 'Standard'}
                  </p>
                </div>
                <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                  {selectedContractor.tradeCategory}
                </span>
              </div>
            )}
          </div>

          {/* Section 4: Defect Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Defect & Fault Details <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={defectDescription}
              onChange={(e) => setDefectDescription(e.target.value)}
              required
              placeholder="Describe the defect, alarm codes, observed symptoms, affected floors/areas, or urgent safety concerns..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>

          {/* Section 5: Logged By Attribution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Callout Logged By (Staff Identity)
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={loggedBy}
                  onChange={(e) => setLoggedBy(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex items-end">
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 w-full flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Callout will be dispatched immediately into <strong>Active Callouts</strong> until contractor attends.</span>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition shadow-sm hover:shadow flex items-center gap-2 cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Dispatch Callout Record
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
