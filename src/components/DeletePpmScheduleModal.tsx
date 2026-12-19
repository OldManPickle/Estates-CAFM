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
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex justify-end animate-fadeIn"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 shadow-2xl max-w-xl w-full h-full border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-drawer-slide-in"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-rose-50 via-white to-rose-50/40 dark:from-rose-950/60 dark:via-slate-900 dark:to-rose-950/30 p-5 border-b border-rose-100 dark:border-rose-900/50 flex items-start justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-xs shrink-0">
              <Trash2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Delete Existing PPM Schedule</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800">
                  Danger Action
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Remove scheduled service dates from CAFM assets &amp; clear compliance matrix
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Warning Banner */}
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <div className="font-bold">What happens when you delete the PPM schedule:</div>
              <ul className="list-disc list-inside space-y-0.5 text-rose-800/90 dark:text-rose-300/90 text-[11px]">
                <li>Clears the <strong className="text-rose-950 dark:text-rose-100 font-semibold">'Next Service Date'</strong> (nextDueDate) field on selected assets.</li>
                <li>Resets upcoming scheduled PPM tasks to an unscheduled state.</li>
                <li>Allows you to upload or assign a fresh PPM schedule without old conflicting dates.</li>
              </ul>
            </div>
          </div>

          {/* Scope Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              Select Assets Scope
            </label>
            <div className="space-y-2">
              <label 
                className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                  scope === 'all'
                    ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/40 shadow-2xs font-semibold text-rose-950 dark:text-rose-100'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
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
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                  {totalAssetsCount} assets ({scheduledAssetsCount} scheduled)
                </span>
              </label>

              {isFiltered && filteredAssetsCount < totalAssetsCount && (
                <label 
                  className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                    scope === 'filtered'
                      ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/40 shadow-2xs font-semibold text-rose-950 dark:text-rose-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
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
                      <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Filtered Assets Only</span>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 font-bold border border-blue-200 dark:border-blue-800">
                    {filteredAssetsCount} assets
                  </span>
                </label>
              )}

              {selectedAssetsCount > 0 && (
                <label 
                  className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                    scope === 'selected'
                      ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/40 shadow-2xs font-semibold text-rose-950 dark:text-rose-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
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
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Checked / Selected Assets</span>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-200 dark:border-emerald-800">
                    {selectedAssetsCount} assets
                  </span>
                </label>
              )}
            </div>
          </div>

          {/* Additional Options */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={resetFrequency}
                onChange={(e) => setResetFrequency(e.target.checked)}
                className="mt-0.5 rounded text-rose-600 focus:ring-rose-500"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-800 dark:text-slate-200">Also reset PPM Frequency to 'None / Unscheduled'</div>
                <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                  Leave unchecked if you want to keep maintenance intervals (e.g. Annual, Quarterly) and only wipe the scheduled dates.
                </div>
              </div>
            </label>
          </div>

          {/* Deletion Summary Box */}
          <div className="rounded-xl border border-dashed border-rose-300 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/30 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Assets affected by deletion:</span>
            </div>
            <span className="text-sm font-black text-rose-900 dark:text-rose-300 font-mono">
              {targetCount} Assets
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-900/90 px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition cursor-pointer disabled:opacity-50"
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
