import React, { useState, useMemo } from 'react';
import { AssetItem, PPMFrequency } from '../types';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  X,
  Copy,
  CheckCircle2,
} from 'lucide-react';

export interface CloneAssetConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetsToClone: AssetItem[];
  existingAssetCodes: string[];
  onConfirmClone: (clonedAssets: AssetItem[]) => void;
}

export const CloneAssetConfirmationModal: React.FC<CloneAssetConfirmationModalProps> = ({
  isOpen,
  onClose,
  assetsToClone,
  existingAssetCodes,
  onConfirmClone,
}) => {
  const [codeSuffix, setCodeSuffix] = useState<string>('-COPY');
  const [copyLogs, setCopyLogs] = useState<boolean>(false);
  const [resetDueDate, setResetDueDate] = useState<boolean>(false);
  const [appendCopyTagToDesc, setAppendCopyTagToDesc] = useState<boolean>(true);

  // Helper to calculate next due date from today
  const calculateNewDueDate = (frequency: PPMFrequency): string => {
    const d = new Date();
    switch (frequency) {
      case 'Daily':
        d.setDate(d.getDate() + 1);
        break;
      case 'Weekly':
        d.setDate(d.getDate() + 7);
        break;
      case 'Monthly':
        d.setMonth(d.getMonth() + 1);
        break;
      case 'Bi-Monthly':
        d.setMonth(d.getMonth() + 2);
        break;
      case 'Quarterly':
        d.setMonth(d.getMonth() + 3);
        break;
      case 'Semi-Annual':
        d.setMonth(d.getMonth() + 6);
        break;
      case 'Annual':
        d.setFullYear(d.getFullYear() + 1);
        break;
      case '2-Year':
        d.setFullYear(d.getFullYear() + 2);
        break;
      case '3-Year':
        d.setFullYear(d.getFullYear() + 3);
        break;
      case '5-Year':
        d.setFullYear(d.getFullYear() + 5);
        break;
      default:
        d.setMonth(d.getMonth() + 3);
        break;
    }
    return d.toISOString().split('T')[0];
  };

  // Preview generated cloned objects
  const previewClonedAssets = useMemo(() => {
    const usedCodes = new Set(existingAssetCodes.map((c) => c.toUpperCase().trim()));
    const result: AssetItem[] = [];

    assetsToClone.forEach((original, idx) => {
      const baseCode = original.assetCode.trim().toUpperCase();
      const cleanSuffix = codeSuffix.trim().toUpperCase() || '-COPY';
      
      let candidate = `${baseCode}${cleanSuffix}`;
      let counter = 2;
      
      // Ensure unique code
      while (usedCodes.has(candidate)) {
        candidate = `${baseCode}${cleanSuffix}-${counter}`;
        counter++;
      }
      usedCodes.add(candidate);

      const newDesc = appendCopyTagToDesc
        ? `${original.assetDescription} (Copy)`
        : original.assetDescription;

      const newDueDate = resetDueDate
        ? calculateNewDueDate(original.ppmFrequency)
        : original.nextDueDate;

      const clonedLogs = copyLogs && original.maintenanceLogs
        ? original.maintenanceLogs.map((l, lIdx) => ({
            ...l,
            id: `log-cloned-${Date.now()}-${idx}-${lIdx}`,
          }))
        : [];

      result.push({
        ...original,
        id: `AST-CLONE-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
        assetCode: candidate,
        assetDescription: newDesc,
        nextDueDate: newDueDate,
        maintenanceLogs: clonedLogs,
        updatedAt: new Date().toISOString(),
      });
    });

    return result;
  }, [assetsToClone, existingAssetCodes, codeSuffix, copyLogs, resetDueDate, appendCopyTagToDesc]);

  if (!isOpen || assetsToClone.length === 0) return null;

  const count = assetsToClone.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmClone(previewClonedAssets);
  };

  return (
    <SlideOverDrawer
      id="clone-asset-modal-overlay"
      panelId="clone-asset-modal"
      size="2xl"
      ariaLabelledBy="clone-asset-modal-title"
      onClose={onClose}
    >
        {/* Unified Black Window Header */}
        <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-4 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-teal-600/20 border-teal-500/40 text-teal-300">
              <Copy className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                <span>CLONE ASSET</span>
                <span className="text-slate-600">·</span>
                <span className="text-teal-300 font-semibold tabular-nums">
                  {count} {count === 1 ? 'RECORD' : 'RECORDS'}
                </span>
              </div>
              <h2 id="clone-asset-modal-title" className="text-base font-bold text-white tracking-tight truncate">
                Clone &amp; Duplicate {count === 1 ? 'Asset' : `${count} Assets`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-clone-modal"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title="Close drawer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Modal Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden text-slate-700 dark:text-slate-300">
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5 bg-white dark:bg-slate-900">
            {/* Options Card */}
            <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Cloning Configuration
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Generate independent equipment copies with unique CAFM tags.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="input-clone-code-suffix" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Asset Code Suffix Tag
                  </label>
                  <input
                    id="input-clone-code-suffix"
                    type="text"
                    value={codeSuffix}
                    onChange={(e) => setCodeSuffix(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-sm uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 outline-none"
                    placeholder="e.g. -COPY or -CLONE"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Appended to create non-conflicting equipment tags.
                  </p>
                </div>

                <div className="space-y-2.5 pt-1 sm:pt-5">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      id="chk-clone-append-desc"
                      type="checkbox"
                      checked={appendCopyTagToDesc}
                      onChange={(e) => setAppendCopyTagToDesc(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600 cursor-pointer w-4 h-4"
                    />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      Append "(Copy)" to description
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      id="chk-clone-reset-dates"
                      type="checkbox"
                      checked={resetDueDate}
                      onChange={(e) => setResetDueDate(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600 cursor-pointer w-4 h-4"
                    />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      Reset next PPM due date from today
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      id="chk-clone-copy-logs"
                      type="checkbox"
                      checked={copyLogs}
                      onChange={(e) => setCopyLogs(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600 cursor-pointer w-4 h-4"
                    />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      Copy existing maintenance log history
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* Preview of Assets to be Created */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  Preview Cloned Records ({previewClonedAssets.length})
                </span>
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Ready to register
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-700/80 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {previewClonedAssets.map((cloned, idx) => {
                  const original = assetsToClone[idx];
                  return (
                    <div key={cloned.id} className="px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap font-mono text-[11px]">
                          <span className="line-through text-slate-400 dark:text-slate-500">
                            {original?.assetCode}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">→</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {cloned.assetCode}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600">·</span>
                          <span className="font-sans text-slate-500 dark:text-slate-400">
                            {cloned.building}
                          </span>
                        </div>
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate" title={cloned.assetDescription}>
                          {cloned.assetDescription}
                        </p>
                      </div>

                      <div className="text-right shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400">
                        {cloned.ppmFrequency}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <footer className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              id="btn-cancel-clone"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              id="btn-confirm-clone"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm &amp; Clone {count === 1 ? '1 Asset' : `${count} Assets`}</span>
            </button>
          </footer>
        </form>
    </SlideOverDrawer>
  );
};
