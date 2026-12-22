import React, { useEffect, useMemo } from 'react';
import { 
  AlertCircle, 
  ArrowRight, 
  Check, 
  X, 
  ShieldAlert, 
  Sparkles, 
} from 'lucide-react';

export interface FieldChangeDiff {
  fieldName: string;
  label: string;
  oldValue: any;
  newValue: any;
  isModified?: boolean;
}

export interface ConfirmationDialogProps<T extends Record<string, any> = Record<string, any>> {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  targetLabel?: string;
  entityType?: 'asset' | 'contractor' | 'generic';
  originalData?: T | null;
  newData?: T | null;
  changes?: FieldChangeDiff[];
  fieldLabels?: Record<string, string>;
  excludedFields?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isSaving?: boolean;
  warningMessage?: string;
}

const DEFAULT_ASSET_LABELS: Record<string, string> = {
  assetCode: 'Equipment Code / Tag',
  assetDescription: 'Asset Description',
  building: 'Building / Premise',
  location: 'Specific Location / Room',
  assetSystem: 'System / Discipline',
  assetStatus: 'Operational Status',
  sfg20Tier: 'SFG20 Statutory Tier',
  sfg20Code: 'SFG20 Code',
  ppmFrequency: 'PPM Cadence',
  nextDueDate: 'Next Service Due Date',
  lastCompletedDate: 'Last Service Completed Date',
  assignedTo: 'Assigned Contractor',
  bsriaRisk: 'BSRIA Risk Score',
  bsriaScore: 'BSRIA Score Value',
  priority: 'Operational Priority',
  serialNumber: 'Serial Number',
  modelNumber: 'Model Number',
  manufacturer: 'Manufacturer',
  notes: 'Engineering & Maintenance Notes',
  assetQuantity: 'Asset Quantity',
  permitRequired: 'Permit to Work Required',
  maintenanceNotes: 'Maintenance Protocol Notes',
};

const DEFAULT_CONTRACTOR_LABELS: Record<string, string> = {
  companyName: 'Company Name',
  tradeCategory: 'Primary Trade Category',
  accountNumber: 'Account / Vendor Number',
  status: 'Contractor Status',
  primaryContactName: 'Lead Contact Name',
  email: 'Email Address',
  officePhone: 'Office Telephone',
  emergencyPhone: '24/7 Emergency Out-of-Hours',
  address: 'Registered Depot / Address',
  slaLevel: 'SLA Response Tier',
  insuranceExpiry: 'Public Liability Insurance Expiry',
  contractRenewalDate: 'Contract Renewal Date',
  notes: 'Scope of Works & Accreditations',
};

const DEFAULT_EXCLUDED_FIELDS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'clocOwner',
  'isVirtualParent',
  'parentAssetCode',
  'virtualChildCount',
  'maintenanceLogs',
]);

export const formatDisplayValue = (val: any): string => {
  if (val === null || val === undefined || val === '') {
    return '(Empty / Unassigned)';
  }
  if (typeof val === 'boolean') {
    return val ? 'Yes' : 'No';
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '(Empty List)';
    return `${val.length} item${val.length === 1 ? '' : 's'}`;
  }
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val);
    } catch {
      return '[Object]';
    }
  }
  return String(val).trim();
};

export function ConfirmationDialog<T extends Record<string, any>>({
  isOpen,
  onConfirm,
  onCancel,
  onClose,
  title,
  subtitle,
  targetLabel,
  entityType = 'generic',
  originalData,
  newData,
  changes: explicitChanges,
  fieldLabels = {},
  excludedFields = [],
  confirmLabel,
  cancelLabel = 'Return to Form',
  isDestructive = false,
  isSaving = false,
  warningMessage,
}: ConfirmationDialogProps<T>) {
  const handleClose = onCancel || onClose || (() => {});

  // Handle keyboard escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen || isSaving) return;
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, handleClose]);

  // Determine if this is a creation (no prior original state)
  const isCreateMode = originalData === null || originalData === undefined;

  // Dictionary lookup for labels
  const dictionary = useMemo(() => {
    if (entityType === 'asset') {
      return { ...DEFAULT_ASSET_LABELS, ...fieldLabels };
    }
    if (entityType === 'contractor') {
      return { ...DEFAULT_CONTRACTOR_LABELS, ...fieldLabels };
    }
    return { ...DEFAULT_ASSET_LABELS, ...DEFAULT_CONTRACTOR_LABELS, ...fieldLabels };
  }, [entityType, fieldLabels]);

  const excluded = useMemo(() => {
    const set = new Set([...DEFAULT_EXCLUDED_FIELDS, ...excludedFields]);
    return set;
  }, [excludedFields]);

  // Compute deep diffs if explicit changes are not provided
  const computedDiffs = useMemo<FieldChangeDiff[]>(() => {
    if (explicitChanges && explicitChanges.length > 0) {
      return explicitChanges.map((c) => ({
        ...c,
        isModified: formatDisplayValue(c.oldValue) !== formatDisplayValue(c.newValue),
      }));
    }

    if (!newData) return [];

    // If create mode, we can show populated fields as additions
    if (isCreateMode) {
      const diffs: FieldChangeDiff[] = [];
      Object.keys(newData).forEach((key) => {
        if (excluded.has(key)) return;
        const val = newData[key];
        if (val !== undefined && val !== null && val !== '') {
          diffs.push({
            fieldName: key,
            label: dictionary[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase()),
            oldValue: null,
            newValue: val,
            isModified: true,
          });
        }
      });
      return diffs;
    }

    // Edit mode: compare originalData vs newData
    const diffs: FieldChangeDiff[] = [];
    const allKeys = new Set([...Object.keys(originalData || {}), ...Object.keys(newData || {})]);

    allKeys.forEach((key) => {
      if (excluded.has(key)) return;
      const oldVal = originalData ? originalData[key] : undefined;
      const newVal = newData ? newData[key] : undefined;

      const formattedOld = formatDisplayValue(oldVal);
      const formattedNew = formatDisplayValue(newVal);

      if (formattedOld !== formattedNew) {
        diffs.push({
          fieldName: key,
          label: dictionary[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase()),
          oldValue: oldVal,
          newValue: newVal,
          isModified: true,
        });
      }
    });

    return diffs;
  }, [explicitChanges, originalData, newData, isCreateMode, excluded, dictionary]);

  if (!isOpen) return null;

  // Title & Subtitle fallbacks
  const modalTitle = title || (
    isCreateMode
      ? entityType === 'asset'
        ? 'Confirm New Asset Registration'
        : entityType === 'contractor'
        ? 'Confirm New Contractor Registration'
        : 'Confirm New Record Registration'
      : entityType === 'asset'
      ? 'Review & Confirm Proposed Asset Changes'
      : entityType === 'contractor'
      ? 'Review & Confirm Contractor Changes'
      : 'Review & Confirm Proposed Changes'
  );

  const modalSubtitle = subtitle || (
    isCreateMode
      ? 'Please review the initial values before writing this record to the CAFM database.'
      : 'Please verify the modifications below before persisting to the CAFM database.'
  );

  const defaultConfirmLabel = confirmLabel || (
    isCreateMode
      ? 'Confirm & Register into Database'
      : 'YES, Apply Changes'
  );

  // Fallback target label if not supplied
  const effectiveTargetLabel = targetLabel || (
    isCreateMode
      ? newData && ('assetCode' in newData ? `${newData.assetCode} - ${newData.assetDescription || 'New Asset'}` : 'companyName' in newData ? `${newData.companyName}` : 'New Record')
      : originalData && ('assetCode' in originalData ? `${originalData.assetCode} - ${originalData.assetDescription || 'Asset'}` : 'companyName' in originalData ? `${originalData.companyName}` : 'Current Record')
  ) || 'Estate Record';

  return (
    <div
      id="confirmation-dialog-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 dark:bg-slate-950/90 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmation-dialog-title"
    >
      <div
        id="confirmation-dialog-container"
        className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border-2 border-slate-300 dark:border-slate-700 w-full max-w-3xl overflow-hidden my-4 flex flex-col max-h-[90vh] animate-scaleUp text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <header className="bg-slate-900 dark:bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                isDestructive
                  ? 'bg-rose-600/20 border-rose-500/40 text-rose-300'
                  : isCreateMode
                  ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-blue-600/20 border-blue-500/40 text-blue-300'
              }`}
            >
              {isDestructive ? (
                <ShieldAlert className="w-4 h-4" />
              ) : isCreateMode ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div
                className={`text-[11px] font-mono font-semibold ${
                  isDestructive
                    ? 'text-rose-400'
                    : isCreateMode
                    ? 'text-emerald-300'
                    : 'text-blue-300'
                }`}
              >
                {isDestructive
                  ? 'CONFIRM DELETION'
                  : isCreateMode
                  ? 'NEW RECORD CONFIRMATION'
                  : 'CHANGE CONFIRMATION'}
              </div>
              <h3
                id="confirmation-dialog-title"
                className="text-base font-bold tracking-tight text-white leading-snug truncate"
              >
                {modalTitle}
              </h3>
              {modalSubtitle && (
                <p className="text-xs text-slate-400 mt-0.5 truncate">{modalSubtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            aria-label="Cancel confirmation"
            title="Cancel and return"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Target Entity Banner */}
        <div className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-2.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {isCreateMode ? 'New Record:' : 'Target Record:'}
            </span>
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate font-mono">
              {effectiveTargetLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isCreateMode ? (
              <span className="px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                New Registration ({computedDiffs.length} fields)
              </span>
            ) : (
              <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                computedDiffs.length > 0 
                  ? 'bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-300 border border-blue-200 dark:border-blue-800' 
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}>
                {computedDiffs.length} {computedDiffs.length === 1 ? 'Field Modified' : 'Fields Modified'}
              </span>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* Create Mode: Record Summary Card */}
          {isCreateMode ? (
            <div className="space-y-4">
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-2xs bg-white dark:bg-slate-800/70">
                <div className="bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider py-2.5 px-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span>Initial Record Specification</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Verify before persisting</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-700/60 max-h-[50vh] overflow-y-auto">
                  {computedDiffs.map((diff, idx) => (
                    <div
                      key={`create-field-${diff.fieldName}-${idx}`}
                      className="grid grid-cols-12 py-2.5 px-4 items-center hover:bg-slate-50/70 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <div className="col-span-5 sm:col-span-4 pr-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                          {diff.label}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-400">
                          {diff.fieldName}
                        </span>
                      </div>
                      <div className="col-span-7 sm:col-span-8 pl-2 flex items-center">
                        <span className="text-xs font-bold text-emerald-950 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 px-2.5 py-1 rounded break-words max-w-full font-mono tabular-nums">
                          {formatDisplayValue(diff.newValue)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 rounded-lg flex items-start gap-2.5 text-emerald-950 dark:text-emerald-200 text-xs">
                <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Confirming this registration will create the record in the CAFM estate register, sync with local storage, and propagate to Cloud Firestore.
                </span>
              </div>
            </div>
          ) : (
            /* Edit Mode: Side-by-Side Comparison Columns */
            <div className="space-y-4">
              {computedDiffs.length > 0 ? (
                <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-hidden shadow-2xs bg-white dark:bg-slate-900">
                  {/* Table Header: Side-by-Side columns */}
                  <div className="grid grid-cols-12 bg-slate-100/95 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider py-2.5 px-4 border-b border-slate-200 dark:border-slate-700">
                    <div className="col-span-4">Field / Attribute</div>
                    <div className="col-span-4 text-slate-600 dark:text-slate-400">Current Value (Before)</div>
                    <div className="col-span-4 text-emerald-900 dark:text-emerald-400">Proposed Value (After)</div>
                  </div>

                  {/* Table Rows */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[50vh] overflow-y-auto">
                    {computedDiffs.map((change, index) => {
                      const oldFormatted = formatDisplayValue(change.oldValue);
                      const newFormatted = formatDisplayValue(change.newValue);
                      const isUnchanged = oldFormatted === newFormatted;

                      return (
                        <div
                          key={`diff-${change.fieldName}-${index}`}
                          className={`grid grid-cols-12 items-center py-2.5 px-4 transition-colors ${
                            isUnchanged
                              ? 'hover:bg-slate-50/60 dark:hover:bg-slate-800/50'
                              : 'bg-emerald-50/20 dark:bg-emerald-950/20 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          {/* Field Info */}
                          <div className="col-span-4 pr-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                              {change.label}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                              {change.fieldName}
                            </span>
                          </div>

                          {/* Current Value (Before) - Muted strikethrough badge */}
                          <div className="col-span-4 pr-3">
                            <span className="inline-block text-xs font-medium text-slate-600 dark:text-slate-400 line-through decoration-slate-400 dark:decoration-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded break-words max-w-full font-mono tabular-nums">
                              {oldFormatted}
                            </span>
                          </div>

                          {/* Proposed Value (After) - Highlighted emerald badge */}
                          <div className="col-span-4 pl-1 flex items-center gap-1.5">
                            <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 hidden sm:inline" />
                            <span
                              className={`text-xs font-bold block break-words px-2.5 py-0.5 rounded border font-mono tabular-nums max-w-full ${
                                isUnchanged
                                  ? 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                                  : 'text-emerald-950 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-800 shadow-2xs'
                              }`}
                            >
                              {newFormatted}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* No Modifications Detected */
                <div className="p-6 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <Check className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-1" />
                  <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">No Modifications Detected</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    All form fields match the current values stored in the database. No updates will be applied.
                  </p>
                </div>
              )}

              {/* Warning / Audit Notice */}
              <div className="p-3 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-lg flex items-start gap-2.5 text-amber-900 dark:text-amber-200 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {warningMessage ||
                    'Confirming these changes will update the active register, write an immutable entry to the Session Audit Log, and synchronize with the live cloud database.'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer with YES/NO actions */}
        <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-3.5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <button
            id="btn-confirmation-dialog-cancel"
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
          >
            <X className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>{cancelLabel}</span>
          </button>

          <button
            id="btn-confirmation-dialog-confirm"
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-black uppercase tracking-wider text-white rounded-lg transition-all cursor-pointer shadow-sm disabled:opacity-60 ${
              isDestructive
                ? 'bg-rose-700 hover:bg-rose-800'
                : isCreateMode
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-blue-900 hover:bg-blue-950 dark:bg-blue-700 dark:hover:bg-blue-600'
            }`}
          >
            {isSaving ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Persisting...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>{defaultConfirmLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmationDialog;
