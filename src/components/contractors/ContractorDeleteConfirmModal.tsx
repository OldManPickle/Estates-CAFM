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
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div 
        id="delete-contractor-modal"
        className="bg-white dark:bg-slate-900 border-2 border-red-300 dark:border-red-800 rounded-xl shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-full bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-400 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
              Delete Contractor Record?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
              Are you sure you want to remove <strong className="text-slate-900 dark:text-white font-bold">{contractor.companyName}</strong> ({contractor.accountNumber}) from the contractor register?
            </p>
          </div>
        </div>

        {linkedAssetsCount > 0 && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800 rounded-lg text-xs font-bold text-amber-900 dark:text-amber-200 space-y-1">
            <div className="flex items-center gap-1.5 text-amber-950 dark:text-amber-200 font-black uppercase">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Warning: Active Asset Assignments</span>
            </div>
            <p className="text-[11px] font-medium leading-normal">
              There are currently <strong className="text-amber-950 dark:text-amber-100 font-black">{linkedAssetsCount} asset(s)</strong> in the register assigned to this contractor. Deleting will not delete the assets, but will leave their assigned vendor as unlinked.
            </p>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border-2 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold uppercase transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            id="confirm-delete-contractor-btn"
            type="button"
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-black uppercase tracking-wider transition shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Contractor</span>
          </button>
        </div>
      </div>
    </div>
  );
};
