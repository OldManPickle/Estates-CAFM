import React, { useState, useEffect } from 'react';
import { AssetItem, SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus } from '../types';
import { toNaturalLanguageSystem, getSystemCoverage } from '../utils/assetSystems';
import { 
  X, 
  Calendar, 
  Clock, 
  ShieldAlert, 
  User, 
  CheckCircle2 
} from 'lucide-react';
import { ChangeConfirmationModal, FieldChangeDiff } from './ChangeConfirmationModal';

interface PPMEditModalProps {
  asset: AssetItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedAsset: AssetItem) => void;
}

const DEFAULT_PPM_EMPTY_ASSET: AssetItem = {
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

export const PPMEditModal: React.FC<PPMEditModalProps> = ({
  asset,
  isOpen,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<AssetItem>(() => asset ? { ...asset } : { ...DEFAULT_PPM_EMPTY_ASSET });
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<FieldChangeDiff[]>([]);

  useEffect(() => {
    if (asset) {
      setFormData({ ...asset });
    }
  }, [asset]);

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

  const calculatePpmDiffs = (): FieldChangeDiff[] => {
    if (!asset) return [];
    const diffs: FieldChangeDiff[] = [];

    const check = (fieldName: string, label: string, oldVal: any, newVal: any) => {
      const o = oldVal === undefined || oldVal === null ? '' : String(oldVal).trim();
      const n = newVal === undefined || newVal === null ? '' : String(newVal).trim();
      if (o !== n) {
        diffs.push({ fieldName, label, oldValue: oldVal, newValue: newVal });
      }
    };

    check('ppmFrequency', 'PPM Frequency', asset.ppmFrequency, formData.ppmFrequency);
    check('nextDueDate', 'Next Service Due Date', asset.nextDueDate || asset.nextServiceDate, formData.nextDueDate || formData.nextServiceDate);
    check('assignedTo', 'Assigned Contractor', asset.assignedTo, formData.assignedTo);
    check('sfg20Tier', 'SFG20 Statutory Tier', asset.sfg20Tier, formData.sfg20Tier);
    check('bsriaRisk', 'BSRIA Risk Score', asset.bsriaRisk, formData.bsriaRisk);
    check('assetStatus', 'Operational Status', asset.assetStatus, formData.assetStatus);
    check('permitRequired', 'Permit Required', asset.permitRequired, formData.permitRequired);
    check('estimatedHours', 'Estimated Labour Hours', asset.estimatedHours, formData.estimatedHours);

    return diffs;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const diffs = calculatePpmDiffs();
    if (diffs.length > 0) {
      setPendingChanges(diffs);
      setIsConfirmModalOpen(true);
    } else {
      executeCommitPpm();
    }
  };

  const executeCommitPpm = () => {
    setIsConfirmModalOpen(false);
    onSave({
      ...formData,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  if (!isOpen || !asset) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-lg shadow-2xl border-2 border-slate-200 w-full max-w-2xl overflow-hidden my-8">
        
        {/* Modal Header - Bold Typography */}
        <div className="bg-blue-900 text-white px-6 py-4 flex items-start justify-between gap-3 border-b-2 border-blue-950">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2 rounded bg-blue-800 text-white shrink-0 font-bold mt-0.5">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <h2 className="text-base font-black tracking-tight uppercase">PPM Scheduler &amp; Compliance</h2>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded font-black bg-blue-950 text-blue-200 border border-blue-800 uppercase">
                  {formData.assetCode}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-300 uppercase tracking-wide break-words leading-tight">
                {formData.assetDescription}
              </p>
            </div>
          </div>
          
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded hover:bg-blue-800 transition-colors shrink-0 cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSave} className="p-6 space-y-5 text-xs text-slate-700">
          
          {/* Asset Info Summary Strip */}
          <div className="bg-slate-50 border-2 border-slate-200 rounded-lg p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div>
              <span className="block text-[10px] font-black tracking-widest text-slate-400 uppercase">Building</span>
              <span className="font-bold text-slate-900 uppercase">{formData.building}</span>
            </div>
            <div>
              <span className="block text-[10px] font-black tracking-widest text-slate-400 uppercase">Location</span>
              <span className="font-bold text-slate-900 truncate block uppercase">{formData.location}</span>
            </div>
            <div>
              <span className="block text-[10px] font-black tracking-widest text-slate-400 uppercase">System / Discipline</span>
              <span className="font-bold text-slate-900 block truncate" title={`${toNaturalLanguageSystem(formData.assetSystem)} — Covers: ${getSystemCoverage(formData.assetSystem)}`}>
                {toNaturalLanguageSystem(formData.assetSystem)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-black tracking-widest text-slate-400 uppercase">Group</span>
              <span className="font-bold text-slate-900 uppercase">{formData.assetGroup}</span>
            </div>
          </div>

          {/* Section 1: PPM Frequency & Schedule */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 mb-3 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-blue-700" />
              1. PPM Frequency & Target Date
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Frequency */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  PPM Frequency Interval *
                </label>
                <select
                  value={formData.ppmFrequency}
                  onChange={(e) => handleChange('ppmFrequency', e.target.value as PPMFrequency)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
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
              </div>

              {/* Next Due Date */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  Next Due Date (YYYY-MM-DD) *
                </label>
                <input
                  type="date"
                  value={formData.nextDueDate || ''}
                  onChange={(e) => handleChange('nextDueDate', e.target.value)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold focus:border-blue-700 outline-none"
                  required
                />
              </div>
            </div>

            {/* PLR Quick Presets */}
            <div className="mt-3 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-black tracking-wider text-slate-400 uppercase">PLR PRESETS:</span>
              <button
                type="button"
                onClick={() => setQuickDate(1)}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-800 rounded text-[10px] font-black uppercase transition-colors border-2 border-slate-200 hover:border-blue-700"
              >
                +1 Month
              </button>
              <button
                type="button"
                onClick={() => setQuickDate(3)}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-800 rounded text-[10px] font-black uppercase transition-colors border-2 border-slate-200 hover:border-blue-700"
              >
                +3 Months (Quarter)
              </button>
              <button
                type="button"
                onClick={() => setQuickDate(6)}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-800 rounded text-[10px] font-black uppercase transition-colors border-2 border-slate-200 hover:border-blue-700"
              >
                +6 Months (Semi)
              </button>
              <button
                type="button"
                onClick={() => setQuickDate(12)}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-800 rounded text-[10px] font-black uppercase transition-colors border-2 border-slate-200 hover:border-blue-700"
              >
                +1 Year (Annual)
              </button>
            </div>
          </div>

          {/* Section 2: CAFM Alignment (SFG20 & BSRIA) */}
          <div className="pt-3 border-t-2 border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 mb-3 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              2. SFG20 Compliance Tier & BSRIA Risk
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              
              {/* SFG20 Tier */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  SFG20 Compliance Tier
                </label>
                <select
                  value={formData.sfg20Tier}
                  onChange={(e) => handleChange('sfg20Tier', e.target.value as SFG20Tier)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
                >
                  <option value="Statutory">STATUTORY (RED)</option>
                  <option value="Mandatory">MANDATORY (ORANGE)</option>
                  <option value="Discretionary">DISCRETIONARY (BLUE)</option>
                </select>
              </div>

              {/* BSRIA Risk */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  BSRIA Criticality
                </label>
                <select
                  value={formData.bsriaRisk}
                  onChange={(e) => {
                    const r = e.target.value as BSRIARisk;
                    const scores: Record<BSRIARisk, number> = { Critical: 5, High: 4, Medium: 3, Low: 1 };
                    handleChange('bsriaRisk', r);
                    handleChange('bsriaScore', scores[r]);
                  }}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
                >
                  <option value="Critical">CRITICAL (SCORE 5)</option>
                  <option value="High">HIGH (SCORE 4)</option>
                  <option value="Medium">MEDIUM (SCORE 3)</option>
                  <option value="Low">LOW (SCORE 1-2)</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  Operational Status
                </label>
                <select
                  value={formData.assetStatus}
                  onChange={(e) => handleChange('assetStatus', e.target.value as AssetStatus)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
                >
                  <option value="Active">ACTIVE</option>
                  <option value="Under Repair">UNDER REPAIR</option>
                  <option value="Decommissioned">DECOMMISSIONED</option>
                  <option value="Redundant">REDUNDANT</option>
                  <option value="Inactive">INACTIVE</option>
                </select>
              </div>

            </div>
          </div>

          {/* Section 3: Ownership & Permitting (CLOC Framework) */}
          <div className="pt-3 border-t-2 border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 mb-3 flex items-center gap-1.5">
              <User className="w-4 h-4 text-blue-700" />
              3. Operational Ownership (CLOC Framework)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              
              {/* Assigned Contractor / Technician */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  Contractor / Tech
                </label>
                <input
                  type="text"
                  value={formData.assignedTo || ''}
                  onChange={(e) => handleChange('assignedTo', e.target.value)}
                  placeholder="E.G. IN-HOUSE ESTATES"
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
                />
              </div>

              {/* Permit Required */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  Permit Requirement
                </label>
                <select
                  value={formData.permitRequired || 'None'}
                  onChange={(e) => handleChange('permitRequired', e.target.value)}
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
                >
                  <option value="None">NONE REQUIRED</option>
                  <option value="Roof Permit (WAH)">ROOF PERMIT (WAH)</option>
                  <option value="Hot Work">HOT WORK PERMIT</option>
                  <option value="Confined Space">CONFINED SPACE</option>
                  <option value="Lift Motor Room Access">LIFT MOTOR ROOM ACCESS</option>
                  <option value="LV Switchroom Authorisation">LV SWITCHROOM AUTHORISATION</option>
                  <option value="Gas Permit">GAS PERMIT</option>
                </select>
              </div>

              {/* CLOC Owner */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                  CLOC Lead Officer
                </label>
                <input
                  type="text"
                  value={formData.clocOwner || ''}
                  onChange={(e) => handleChange('clocOwner', e.target.value)}
                  placeholder="E.G. ESTATES COMPLIANCE LEAD"
                  className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-bold uppercase focus:border-blue-700 outline-none"
                />
              </div>

            </div>

            {/* Maintenance Notes */}
            <div className="mt-3">
              <label className="block text-[11px] font-black tracking-wider text-slate-700 uppercase mb-1">
                Compliance Specifications & Task Notes
              </label>
              <textarea
                rows={2}
                value={formData.maintenanceNotes || ''}
                onChange={(e) => handleChange('maintenanceNotes', e.target.value)}
                placeholder="Statutory legislation references (e.g. LOLER 1998, BS 5839, ACOP L8), task steps, or access notes..."
                className="w-full px-3 py-2 bg-white border-2 border-slate-200 rounded-lg text-slate-800 text-xs font-medium focus:border-blue-700 outline-none"
              />
            </div>

          </div>

          {/* Modal Actions */}
          <div className="pt-4 border-t-2 border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border-2 border-slate-200 hover:border-slate-300 rounded-lg transition-colors uppercase tracking-wider"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save & Update Register</span>
            </button>
          </div>

        </form>

      </div>

      {/* Change Confirmation Modal */}
      <ChangeConfirmationModal
        isOpen={isConfirmModalOpen}
        title="Review & Confirm PPM Schedule Changes"
        subtitle="Please verify the maintenance schedule parameters before saving."
        targetLabel={asset ? `${asset.assetCode} - ${asset.assetDescription || 'Asset'}` : 'PPM Schedule'}
        changes={pendingChanges}
        onConfirm={executeCommitPpm}
        onCancel={() => setIsConfirmModalOpen(false)}
        confirmLabel="YES, Update PPM Schedule"
        cancelLabel="NO, Return to Form"
      />
    </div>
  );
};
