import React, { useState } from 'react';
import { 
  X, 
  Trash2, 
  AlertTriangle, 
  CalendarRange, 
  Check, 
  ShieldAlert,
  Filter,
  CheckSquare
} from 'lucide-react';
import { AssetItem } from '../types';

export interface DeletePpmScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (options: { scope: 'all' | 'filtered' | 'selected'; resetFrequency: boolean }) => void;
  totalAssetsCount: number;
  scheduledAssetsCount: number;
  filteredAssetsCount: number;
  selectedAssetsCount: number;
  isFiltered: boolean;
}

export const DeletePpmScheduleModal: React.FC<DeletePpmScheduleModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  totalAssetsCount,
  scheduledAssetsCount,
  filteredAssetsCount,
  selectedAssetsCount,
  isFiltered,
}) => {
  const [scope, setScope] = useState<'all' | 'filtered' | 'selected'>(() => {
    if (selectedAssetsCount > 0) return 'selected';
    if (isFiltered && filteredAssetsCount < totalAssetsCount) return 'filtered';
    return 'all';
  });
  const [resetFrequency, setResetFrequency] = useState<boolean>(false);
  const [confirmText, setConfirmText] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  if (!isOpen) return null;

  const targetCount =
    scope === 'selected'
      ? selectedAssetsCount
      : scope === 'filtered'
      ? filteredAssetsCount
      : totalAssetsCount;

  const handleConfirm = () => {
    setIsDeleting(true);
    try {
      onConfirm({ scope, resetFrequency });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-50 via-white to-rose-50/40 p-5 border-b border-rose-100 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-xs shrink-0">
              <Trash2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Delete Existing PPM Schedule</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                  Danger Action
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Remove scheduled service dates from CAFM assets &amp; clear compliance matrix
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Warning Banner */}
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-900 space-y-1">
              <div className="font-bold">What happens when you delete the PPM schedule:</div>
              <ul className="list-disc list-inside space-y-0.5 text-rose-800/90 text-[11px]">
                <li>Clears the <strong className="text-rose-950 font-semibold">'Next Service Date'</strong> (nextDueDate) field on selected assets.</li>
                <li>Resets upcoming scheduled PPM tasks to an unscheduled state.</li>
                <li>Allows you to upload or assign a fresh PPM schedule without old conflicting dates.</li>
              </ul>
            </div>
          </div>

          {/* Scope Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Select Assets Scope
            </label>
            <div className="space-y-2">
              <label 
                className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                  scope === 'all'
                    ? 'border-rose-500 bg-rose-50/60 shadow-2xs font-semibold text-rose-950'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="deleteScope"
                    value="all"
                    checked={scope === 'all'}
                    onChange={() => setScope('all')}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  <span>All Active Estate Assets</span>
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                  {totalAssetsCount} assets ({scheduledAssetsCount} scheduled)
                </span>
              </label>

              {isFiltered && filteredAssetsCount < totalAssetsCount && (
                <label 
                  className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                    scope === 'filtered'
                      ? 'border-rose-500 bg-rose-50/60 shadow-2xs font-semibold text-rose-950'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="deleteScope"
                      value="filtered"
                      checked={scope === 'filtered'}
                      onChange={() => setScope('filtered')}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span className="flex items-center gap-1.5">
                      <Filter className="w-3.5 h-3.5 text-blue-600" />
                      <span>Filtered Assets Only</span>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-bold border border-blue-200">
                    {filteredAssetsCount} assets
                  </span>
                </label>
              )}

              {selectedAssetsCount > 0 && (
                <label 
                  className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                    scope === 'selected'
                      ? 'border-rose-500 bg-rose-50/60 shadow-2xs font-semibold text-rose-950'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="deleteScope"
                      value="selected"
                      checked={scope === 'selected'}
                      onChange={() => setScope('selected')}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span className="flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Checked / Selected Assets</span>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                    {selectedAssetsCount} assets
                  </span>
                </label>
              )}
            </div>
          </div>

          {/* Additional Options */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={resetFrequency}
                onChange={(e) => setResetFrequency(e.target.checked)}
                className="mt-0.5 rounded text-rose-600 focus:ring-rose-500"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-800">Also reset PPM Frequency to 'None / Unscheduled'</div>
                <div className="text-slate-500 text-[11px] mt-0.5">
                  Leave unchecked if you want to keep maintenance intervals (e.g. Annual, Quarterly) and only wipe the scheduled dates.
                </div>
              </div>
            </label>
          </div>

          {/* Deletion Summary Box */}
          <div className="rounded-xl border border-dashed border-rose-300 bg-rose-50/40 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-rose-600" />
              <span className="text-xs font-semibold text-slate-700">Assets affected by deletion:</span>
            </div>
            <span className="text-sm font-black text-rose-900 font-mono">
              {targetCount} Assets
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting || targetCount === 0}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>{isDeleting ? 'Deleting Schedule...' : `Delete Schedule (${targetCount} Assets)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
