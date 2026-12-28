import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  FileText,
  Calendar,
  AlertTriangle,
  Check,
  Trash2,
  RefreshCw,
  Clock,
  FileCheck2,
} from 'lucide-react';
import type { ContractorContract, ContractorContractStatus } from '../../types';
import {
  DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS,
  evaluateContractStatus,
  formatContractDateUk,
  getTodayIsoLocal,
  isValidIsoDate,
  validateContractorContract,
} from '../../utils/contractorContracts';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

export type ContractModalMode = 'create' | 'edit' | 'renew';

interface ContractorContractModalProps {
  isOpen: boolean;
  mode: ContractModalMode;
  contractorName: string;
  tradeCategory?: string;
  existingContracts: ContractorContract[];
  targetContract?: ContractorContract | null;
  warningThresholdDays?: number;
  onClose: () => void;
  onSave: (
    nextContracts: ContractorContract[],
    auditAction: 'create' | 'edit' | 'renew',
    contractTitle: string
  ) => void;
  onDelete?: (
    nextContracts: ContractorContract[],
    deletedTitle: string
  ) => void;
}

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

function addDaysIso(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return getTodayIsoLocal();
  const next = new Date(ms + days * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

function addOneYearIso(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
  const d = new Date(Date.UTC(parts[0] + 1, parts[1] - 1, parts[2]));
  // Subtract 1 day for clean 12-month term (e.g. 01 Jan 2026 -> 31 Dec 2026)
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export const ContractorContractModal: React.FC<ContractorContractModalProps> = ({
  isOpen,
  mode,
  contractorName,
  tradeCategory,
  existingContracts,
  targetContract,
  warningThresholdDays = DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [contractRef, setContractRef] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [noticePeriodDays, setNoticePeriodDays] = useState('');
  const [status, setStatus] = useState<ContractorContractStatus>('Active');
  const [scopeSummary, setScopeSummary] = useState('');
  const [documentRef, setDocumentRef] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const today = getTodayIsoLocal();

    if (mode === 'edit' && targetContract) {
      setTitle(targetContract.title || '');
      setContractRef(targetContract.contractRef || '');
      setStartDate(targetContract.startDate || today);
      setEndDate(targetContract.endDate || '');
      setNoticePeriodDays(
        targetContract.noticePeriodDays !== undefined && targetContract.noticePeriodDays !== null
          ? String(targetContract.noticePeriodDays)
          : ''
      );
      setStatus(targetContract.status === 'Renewed' ? 'Renewed' : 'Active');
      setScopeSummary(targetContract.scopeSummary || '');
      setDocumentRef(targetContract.documentRef || '');
      setIsPrimary(Boolean(targetContract.isPrimary));
    } else if (mode === 'renew' && targetContract) {
      const nextStart =
        targetContract.endDate && isValidIsoDate(targetContract.endDate)
          ? addDaysIso(targetContract.endDate, 1)
          : today;
      setTitle(targetContract.title || `${tradeCategory || 'Maintenance'} Service Agreement`);
      setContractRef(
        targetContract.contractRef ? `${targetContract.contractRef}-R` : ''
      );
      setStartDate(nextStart);
      setEndDate(addOneYearIso(nextStart));
      setNoticePeriodDays(
        targetContract.noticePeriodDays !== undefined && targetContract.noticePeriodDays !== null
          ? String(targetContract.noticePeriodDays)
          : '30'
      );
      setStatus('Active');
      setScopeSummary(targetContract.scopeSummary || '');
      setDocumentRef('');
      setIsPrimary(true);
    } else {
      setTitle(`${tradeCategory || 'Maintenance'} Service Agreement`);
      setContractRef('');
      setStartDate(today);
      setEndDate(addOneYearIso(today));
      setNoticePeriodDays('30');
      setStatus('Active');
      setScopeSummary('');
      setDocumentRef('');
      setIsPrimary(existingContracts.filter((c) => c.status !== 'Renewed').length === 0);
    }

    setErrors([]);
    setConfirmDelete(false);
  }, [isOpen, mode, targetContract, tradeCategory, existingContracts]);

  const livePreview = useMemo(() => {
    if (!isValidIsoDate(startDate)) return null;
    if (endDate && (!isValidIsoDate(endDate) || endDate < startDate)) return null;
    const previewContract: ContractorContract = {
      contractId: targetContract?.contractId || 'preview',
      title: title || 'Draft Agreement',
      startDate,
      endDate: endDate || null,
      status: status === 'Renewed' ? 'Renewed' : 'Active',
    };
    return evaluateContractStatus(previewContract, { warningThresholdDays });
  }, [startDate, endDate, status, title, targetContract, warningThresholdDays]);

  if (!isOpen) return null;

  const isLegacyVirtual = Boolean(targetContract?.contractId.startsWith('legacy-'));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedNotice =
      noticePeriodDays.trim() === '' ? undefined : Number(noticePeriodDays.trim());

    const ignoreIds: string[] = [];
    if (mode === 'edit' && targetContract) {
      ignoreIds.push(targetContract.contractId);
    }
    if (mode === 'renew' && targetContract) {
      ignoreIds.push(targetContract.contractId);
    }

    // Filter out synthetic legacy IDs before validating against real stored contracts
    const realExisting = existingContracts.filter(
      (c) => !c.contractId.startsWith('legacy-')
    );

    const validation = validateContractorContract(
      {
        contractId: mode === 'edit' && !isLegacyVirtual ? targetContract?.contractId : undefined,
        title,
        startDate,
        endDate: endDate.trim() || null,
        noticePeriodDays: parsedNotice,
        status,
      },
      realExisting,
      { ignoreContractIds: ignoreIds }
    );

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const nowIso = new Date().toISOString();
    const newId =
      mode === 'edit' && targetContract && !isLegacyVirtual
        ? targetContract.contractId
        : `CTR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const evaluated = evaluateContractStatus(
      {
        contractId: newId,
        title: title.trim(),
        startDate: startDate.trim(),
        endDate: endDate.trim() || null,
        status: status === 'Renewed' ? 'Renewed' : 'Active',
      },
      { warningThresholdDays }
    );

    const savedContract: ContractorContract = {
      contractId: newId,
      contractRef: contractRef.trim() || undefined,
      title: title.trim(),
      startDate: startDate.trim(),
      endDate: endDate.trim() || null,
      noticePeriodDays: parsedNotice,
      status: evaluated.computedStatus,
      scopeSummary: scopeSummary.trim() || undefined,
      documentRef: documentRef.trim() || undefined,
      isPrimary: status === 'Renewed' ? false : isPrimary,
      createdAt:
        mode === 'edit' && targetContract?.createdAt ? targetContract.createdAt : nowIso,
      updatedAt: nowIso,
    };

    let nextContracts: ContractorContract[] = [];

    if (mode === 'renew' && targetContract) {
      // Preserve the previous contract as Renewed (even if it was legacy virtual)
      const previousRecord: ContractorContract = {
        ...targetContract,
        contractId: isLegacyVirtual
          ? `CTR-HIST-${Date.now().toString(36).toUpperCase()}`
          : targetContract.contractId,
        status: 'Renewed',
        isPrimary: false,
        updatedAt: nowIso,
      };
      const others = realExisting
        .filter((c) => c.contractId !== targetContract.contractId)
        .map((c) => (savedContract.isPrimary ? { ...c, isPrimary: false } : c));
      nextContracts = [savedContract, previousRecord, ...others];
    } else if (mode === 'edit' && targetContract) {
      const others = realExisting
        .filter((c) => c.contractId !== targetContract.contractId)
        .map((c) => (savedContract.isPrimary ? { ...c, isPrimary: false } : c));
      nextContracts = [savedContract, ...others];
    } else {
      const others = realExisting.map((c) =>
        savedContract.isPrimary ? { ...c, isPrimary: false } : c
      );
      nextContracts = [savedContract, ...others];
    }

    onSave(nextContracts, mode, savedContract.title);
    onClose();
  };

  const handleConfirmDelete = () => {
    if (!targetContract || !onDelete) return;
    const realExisting = existingContracts.filter(
      (c) => !c.contractId.startsWith('legacy-')
    );
    const nextContracts = realExisting.filter(
      (c) => c.contractId !== targetContract.contractId
    );
    onDelete(nextContracts, targetContract.title);
    onClose();
  };

  const headerTitle =
    mode === 'renew'
      ? 'Renew Service Contract'
      : mode === 'edit'
      ? 'Edit Contractor Contract'
      : 'Add Contractor Contract';

  return (
    <SlideOverDrawer
      id="contractor-contract-modal-backdrop"
      panelId="contractor-contract-dialog"
      size="lg"
      zIndexClass="z-[70]"
      ariaLabelledBy="contractor-contract-modal-title"
      onClose={onClose}
    >
      {/* Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
              {mode === 'renew' ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 truncate">
                {contractorName}
              </div>
              <h2
                id="contractor-contract-modal-title"
                className="text-base font-bold tracking-tight text-white leading-snug"
              >
                {headerTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close contract editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5 bg-white dark:bg-slate-900">
          {mode === 'renew' && targetContract && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
              <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                  Superseding previous agreement
                </span>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Saving this renewal will archive{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {targetContract.title}
                  </span>{' '}
                  ({formatContractDateUk(targetContract.startDate)} →{' '}
                  {formatContractDateUk(targetContract.endDate)}) as{' '}
                  <span className="font-semibold">Renewed</span> and promote the new contract to
                  primary.
                </p>
              </div>
            </div>
          )}

          {errors.length > 0 && (
            <div
              id="contract-validation-errors"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 space-y-1"
              role="alert"
            >
              <div className="flex items-center gap-1.5 font-semibold text-rose-800 dark:text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Please correct the following before saving:</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Title & Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="contract-title-input" className={LABEL_CLASS}>
                Contract Title <span className="text-rose-600">*</span>
              </label>
              <input
                id="contract-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.length) setErrors([]);
                }}
                placeholder="e.g., HVAC Planned Maintenance SLA 2026/27"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contract-ref-input" className={LABEL_CLASS}>
                Contract Ref
              </label>
              <input
                id="contract-ref-input"
                type="text"
                value={contractRef}
                onChange={(e) => setContractRef(e.target.value)}
                placeholder="e.g., SLA-2026-04"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>

          {/* Start & End Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contract-start-date-input" className={LABEL_CLASS}>
                Contract Start Date <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  id="contract-start-date-input"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (errors.length) setErrors([]);
                  }}
                  className={`${INPUT_CLASS} pl-8 font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="contract-end-date-input" className={LABEL_CLASS}>
                  Contract End Date
                </label>
                {endDate && (
                  <button
                    type="button"
                    onClick={() => setEndDate('')}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
                  >
                    Clear (rolling)
                  </button>
                )}
              </div>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  id="contract-end-date-input"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    if (errors.length) setErrors([]);
                  }}
                  className={`${INPUT_CLASS} pl-8 font-mono tabular-nums`}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Leave blank for rolling / open-ended agreements (&ldquo;No end date set&rdquo;).
              </p>
            </div>
          </div>

          {/* Live Computed Expiry Status Preview */}
          {livePreview && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Calculated status:</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    livePreview.computedStatus === 'Expired'
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                      : livePreview.computedStatus === 'Expiring Soon'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : livePreview.computedStatus === 'Renewed'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      livePreview.computedStatus === 'Expired'
                        ? 'bg-rose-600'
                        : livePreview.computedStatus === 'Expiring Soon'
                        ? 'bg-amber-500'
                        : livePreview.computedStatus === 'Renewed'
                        ? 'bg-slate-400'
                        : 'bg-emerald-500'
                    }`}
                  />
                  {livePreview.computedStatus}
                </span>
                {livePreview.hasEndDate && livePreview.daysRemaining !== null && (
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {livePreview.daysRemaining < 0
                      ? `${livePreview.daysOverdue}d overdue`
                      : livePreview.daysRemaining === 0
                      ? 'Ends today'
                      : `${livePreview.daysRemaining}d remaining`}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Notice Period & Record Lifecycle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contract-notice-input" className={LABEL_CLASS}>
                Notice Period (Days)
              </label>
              <input
                id="contract-notice-input"
                type="number"
                min={0}
                max={730}
                value={noticePeriodDays}
                onChange={(e) => setNoticePeriodDays(e.target.value)}
                placeholder="e.g., 30 or 90"
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contract-lifecycle-select" className={LABEL_CLASS}>
                Agreement Lifecycle
              </label>
              <select
                id="contract-lifecycle-select"
                value={status === 'Renewed' ? 'Renewed' : 'Active'}
                onChange={(e) =>
                  setStatus(e.target.value === 'Renewed' ? 'Renewed' : 'Active')
                }
                disabled={mode === 'renew'}
                className={`${INPUT_CLASS} cursor-pointer disabled:opacity-60`}
              >
                <option value="Active">Current / Auto-Calculated from End Date</option>
                <option value="Renewed">Historical / Renewed (Superseded)</option>
              </select>
            </div>
          </div>

          {/* Scope Summary */}
          <div className="space-y-1.5">
            <label htmlFor="contract-scope-input" className={LABEL_CLASS}>
              Scope Summary
            </label>
            <textarea
              id="contract-scope-input"
              rows={3}
              value={scopeSummary}
              onChange={(e) => setScopeSummary(e.target.value)}
              placeholder="Summary of covered systems, statutory inspections, response SLAs, and exclusions..."
              className={`${INPUT_CLASS} resize-none`}
            />
          </div>

          {/* Document Reference */}
          <div className="space-y-1.5">
            <label htmlFor="contract-doc-ref-input" className={LABEL_CLASS}>
              Document / Vault Reference (Optional)
            </label>
            <div className="relative">
              <FileCheck2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                id="contract-doc-ref-input"
                type="text"
                value={documentRef}
                onChange={(e) => setDocumentRef(e.target.value)}
                placeholder="e.g., Signed SLA PDF filename or SharePoint / Vault ref"
                className={`${INPUT_CLASS} pl-8`}
              />
            </div>
          </div>

          {status !== 'Renewed' && (
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                  Set as Primary Contract
                </span>
                Displayed in the Contractors Directory table and at the top of the Contractor
                Passport.
              </span>
            </label>
          )}

          {/* Delete Contract Section in Edit Mode */}
          {mode === 'edit' && targetContract && !isLegacyVirtual && onDelete && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              {!confirmDelete ? (
                <button
                  type="button"
                  id="contract-delete-init-btn"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete this contract record</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-rose-900 dark:text-rose-200">
                    Permanently remove &ldquo;{targetContract.title}&rdquo;?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      id="contract-delete-confirm-btn"
                      onClick={handleConfirmDelete}
                      className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-md font-semibold cursor-pointer"
                    >
                      Delete Contract
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            id="save-contractor-contract-btn"
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {mode === 'renew'
                ? 'Save Renewal'
                : mode === 'edit'
                ? 'Save Contract Changes'
                : 'Add Contract'}
            </span>
          </button>
        </footer>
      </form>
    </SlideOverDrawer>
  );
};
