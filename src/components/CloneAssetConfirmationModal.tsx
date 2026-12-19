import React, { useState, useMemo } from 'react';
import { AssetItem, PPMFrequency } from '../types';
import { 
  X, 
  Copy, 
  Check, 
  AlertCircle, 
  Layers, 
  Calendar, 
  Tag, 
  Sparkles,
  Building,
  CheckCircle2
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
    <div 
      id="clone-asset-modal-overlay"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clone-asset-modal-title"
    >
      <div 
        id="clone-asset-modal"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-2xl h-full overflow-hidden flex flex-col animate-drawer-slide-in"
      >
        {/* Header */}
        <div className="bg-blue-900 dark:bg-blue-950 text-white px-5 py-4 flex items-center justify-between border-b-2 border-blue-950 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded bg-emerald-600 text-white font-bold shadow-xs">
              <Copy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="clone-asset-modal-title" className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
                  Clone &amp; Duplicate {count === 1 ? 'Asset' : `${count} Assets`}
                </h3>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-900 text-emerald-200 border border-emerald-700">
                  {count} Record{count > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-[11px] text-blue-200 font-bold uppercase mt-0.5">
                Generate independent equipment copies with unique CAFM tags
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-clone-modal"
            onClick={onClose}
            className="text-blue-200 hover:text-white p-1 rounded hover:bg-blue-800 transition-colors cursor-pointer"
            title="Cancel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden text-xs text-slate-700 dark:text-slate-300">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          
          {/* Options Card */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-3.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Cloning Configuration Options
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Asset Code Suffix Tag
                </label>
                <input
                  id="input-clone-code-suffix"
                  type="text"
                  value={codeSuffix}
                  onChange={(e) => setCodeSuffix(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 rounded-lg font-mono font-bold text-xs uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  placeholder="E.G. -COPY or -CLONE"
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold mt-1">
                  Appended to create non-conflicting unique equipment tags.
                </p>
              </div>

              <div className="space-y-2 pt-1 sm:pt-4">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="chk-clone-append-desc"
                    type="checkbox"
                    checked={appendCopyTagToDesc}
                    onChange={(e) => setAppendCopyTagToDesc(e.target.checked)}
                    className="rounded border-2 border-slate-300 dark:border-slate-600 text-blue-800 dark:text-blue-500 focus:ring-blue-700 cursor-pointer w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Append "(Copy)" to description
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="chk-clone-reset-dates"
                    type="checkbox"
                    checked={resetDueDate}
                    onChange={(e) => setResetDueDate(e.target.checked)}
                    className="rounded border-2 border-slate-300 dark:border-slate-600 text-blue-800 dark:text-blue-500 focus:ring-blue-700 cursor-pointer w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Reset next PPM due date from today
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="chk-clone-copy-logs"
                    type="checkbox"
                    checked={copyLogs}
                    onChange={(e) => setCopyLogs(e.target.checked)}
                    className="rounded border-2 border-slate-300 dark:border-slate-600 text-blue-800 dark:text-blue-500 focus:ring-blue-700 cursor-pointer w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Copy existing maintenance log history
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Preview of Assets to be Created */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Preview Cloned Records ({previewClonedAssets.length}):
              </span>
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                Ready to merge into database
              </span>
            </div>

            <div className="max-h-52 overflow-y-auto border-2 border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-800/50 shadow-2xs">
              {previewClonedAssets.map((cloned, idx) => {
                const original = assetsToClone[idx];
                return (
                  <div key={cloned.id} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="line-through text-slate-400 dark:text-slate-500 font-mono text-[11px] font-bold">
                          {original?.assetCode}
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 font-bold">→</span>
                        <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 text-[11px] bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                          {cloned.assetCode}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                          • {cloned.building}
                        </span>
                      </div>
                      <p className="font-bold text-slate-800 dark:text-slate-200 truncate" title={cloned.assetDescription}>
                        {cloned.assetDescription}
                      </p>
                    </div>

                    <div className="text-right shrink-0 text-[11px] font-bold">
                      <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 rounded font-semibold border border-blue-200 dark:border-blue-800 uppercase">
                        {cloned.ppmFrequency}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          </div>

          {/* Action Buttons */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              id="btn-cancel-clone"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition-colors uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              id="btn-confirm-clone"
              className="px-5 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs flex items-center gap-2 uppercase tracking-wider cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm &amp; Clone {count === 1 ? '1 Asset' : `${count} Assets`}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
