import React from 'react';
import { ContractorSupplier } from '../../types';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ContractorDeleteConfirmModalProps {
  contractor: ContractorSupplier | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmDelete?: (id: string) => void;
  onConfirm?: (id: string) => void;
  linkedAssetsCount?: number;
}

export const ContractorDeleteConfirmModal: React.FC<ContractorDeleteConfirmModalProps> = ({
  contractor,
  isOpen,
  onClose,
  onConfirmDelete,
  onConfirm,
  linkedAssetsCount = 0,
}) => {
  if (!isOpen || !contractor) return null;

  const handleConfirm = () => {
    if (onConfirmDelete) {
      onConfirmDelete(contractor.id);
    } else if (onConfirm) {
      onConfirm(contractor.id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-contractor-title"
      onClick={onClose}
    >
      <div
        id="delete-contractor-modal"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <header className="bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-semibold text-rose-400">
                PERMANENT REMOVAL
              </div>
              <h3
                id="delete-contractor-title"
                className="text-base font-bold text-white tracking-tight leading-snug"
              >
                Delete Contractor Record
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
            Are you sure you want to remove{' '}
            <strong className="text-slate-900 dark:text-white font-bold">
              {contractor.companyName}
            </strong>{' '}
            (<span className="font-mono">{contractor.accountNumber}</span>) from the contractor
            register?
          </p>

          {linkedAssetsCount > 0 && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg text-xs font-semibold text-amber-900 dark:text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 text-amber-950 dark:text-amber-200 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>Warning: Active Asset Assignments</span>
              </div>
              <p className="text-[11px] font-medium leading-normal">
                There are currently{' '}
                <strong className="text-amber-950 dark:text-amber-100 font-bold font-mono tabular-nums">
                  {linkedAssetsCount}
                </strong>{' '}
                asset{linkedAssetsCount === 1 ? '' : 's'} in the register assigned to this
                contractor. Deleting will not delete the assets, but will leave their assigned
                vendor unlinked.
              </p>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="confirm-delete-contractor-btn"
              type="button"
              onClick={handleConfirm}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Contractor</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
