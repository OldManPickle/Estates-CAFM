import React, { useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  RotateCcw,
  RefreshCw,
  Plus,
  Cloud,
  HardDrive,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Upload,
  ChevronDown,
  ChevronUp,
  X,
  Loader2,
  Clock,
  FileJson,
} from 'lucide-react';
import type {
  CompanyBackupCounts,
  CompanyBackupModuleKey,
  CompanyBackupRecord,
  CompanyFullBackupPayload,
} from '../../types';
import {
  ALL_COMPANY_BACKUP_MODULES,
  COMPANY_BACKUP_MODULES,
  computeRollbackDiffRows,
  formatBackupFileSize,
  getBackupSlotLabel,
  MAX_COMPANY_BACKUP_SLOTS,
  validateImportedBackupJson,
} from '../../utils/companyBackupHelpers';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

export interface CompanyRollbackOptions {
  modules: CompanyBackupModuleKey[];
  saveSafetyBackupFirst: boolean;
}

interface CompanyBackupsCardProps {
  companyId: string;
  companyName: string;
  backups: CompanyBackupRecord[];
  currentCounts: CompanyBackupCounts;
  isLoading: boolean;
  isCreating: boolean;
  isDemoMode?: boolean;
  onRefresh: () => Promise<void> | void;
  onCreateBackupNow: () => Promise<void>;
  onDownloadBackup: (record: CompanyBackupRecord) => Promise<void>;
  onLoadBackupPayload: (record: CompanyBackupRecord) => Promise<CompanyFullBackupPayload>;
  onExecuteRollback: (
    payload: CompanyFullBackupPayload,
    options: CompanyRollbackOptions
  ) => Promise<void>;
}

function formatUkDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTriggerBadge(trigger: CompanyBackupRecord['trigger']): {
  label: string;
  className: string;
} {
  switch (trigger) {
    case 'auto_daily':
      return {
        label: 'Auto Daily',
        className:
          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    case 'pre_rollback':
      return {
        label: 'Pre-Rollback Safety',
        className:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    default:
      return {
        label: 'Manual Backup',
        className:
          'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
  }
}

export const CompanyBackupsCard: React.FC<CompanyBackupsCardProps> = ({
  companyId,
  companyName,
  backups,
  currentCounts,
  isLoading,
  isCreating,
  isDemoMode = false,
  onRefresh,
  onCreateBackupNow,
  onDownloadBackup,
  onLoadBackupPayload,
  onExecuteRollback,
}) => {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [preparingRollbackId, setPreparingRollbackId] = useState<string | null>(null);
  const [showFileRestore, setShowFileRestore] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Safe Rollback Modal state
  const [rollbackTarget, setRollbackTarget] = useState<{
    payload: CompanyFullBackupPayload;
    sourceLabel: string;
    mismatchWarning?: string;
  } | null>(null);
  const [rollbackScope, setRollbackScope] = useState<'full' | 'selected'>('full');
  const [selectedModules, setSelectedModules] = useState<CompanyBackupModuleKey[]>(
    ALL_COMPANY_BACKUP_MODULES
  );
  const [saveSafetyBackupFirst, setSaveSafetyBackupFirst] = useState(true);
  const [confirmWord, setConfirmWord] = useState('');
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [rollbackError, setRollbackError] = useState<string | null>(null);

  useBodyScrollLock(Boolean(rollbackTarget));

  const slots: Array<CompanyBackupRecord | null> = useMemo(() => {
    const out: Array<CompanyBackupRecord | null> = [];
    for (let i = 0; i < MAX_COMPANY_BACKUP_SLOTS; i += 1) {
      out.push(backups[i] || null);
    }
    return out;
  }, [backups]);

  const diffRows = useMemo(() => {
    if (!rollbackTarget) return [];
    const effectiveModules =
      rollbackScope === 'full' ? ALL_COMPANY_BACKUP_MODULES : selectedModules;
    return computeRollbackDiffRows(currentCounts, rollbackTarget.payload.meta.counts).filter((r) =>
      effectiveModules.includes(r.moduleKey)
    );
  }, [rollbackTarget, rollbackScope, selectedModules, currentCounts]);

  const handleCreateNow = async () => {
    setNotice(null);
    try {
      await onCreateBackupNow();
      setNotice({
        type: 'success',
        message: `Full company backup saved for "${companyName}". Your 3 most recent backups are kept automatically.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to create backup right now.',
      });
    }
  };

  const handleDownload = async (record: CompanyBackupRecord) => {
    setDownloadingId(record.id);
    setNotice(null);
    try {
      await onDownloadBackup(record);
      setNotice({
        type: 'success',
        message: `Downloaded ${record.fileName} (${formatBackupFileSize(record.fileSizeBytes)}).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to download backup file.',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleOpenRollbackForSlot = async (record: CompanyBackupRecord, slotIndex: number) => {
    setPreparingRollbackId(record.id);
    setNotice(null);
    try {
      const payload = await onLoadBackupPayload(record);
      setRollbackTarget({
        payload,
        sourceLabel: `${getBackupSlotLabel(slotIndex)} (${formatUkDateTime(record.createdAt)})`,
      });
      setRollbackScope('full');
      setSelectedModules(ALL_COMPANY_BACKUP_MODULES);
      setSaveSafetyBackupFirst(true);
      setConfirmWord('');
      setRollbackError(null);
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to load this backup for rollback.',
      });
    } finally {
      setPreparingRollbackId(null);
    }
  };

  const handleUploadBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotice(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const validation = validateImportedBackupJson(text, companyId);
      if (!validation.valid || !validation.payload) {
        setNotice({
          type: 'error',
          message: validation.error || 'Could not read the selected backup file.',
        });
        return;
      }
      setRollbackTarget({
        payload: validation.payload,
        sourceLabel: `Uploaded File: ${file.name}`,
        mismatchWarning: validation.companyMismatchWarning,
      });
      setRollbackScope('full');
      setSelectedModules(ALL_COMPANY_BACKUP_MODULES);
      setSaveSafetyBackupFirst(true);
      setConfirmWord('');
      setRollbackError(null);
    };
    reader.onerror = () => {
      setNotice({ type: 'error', message: 'Failed to read the selected file from your device.' });
    };
    reader.readAsText(file);
  };

  const toggleModule = (key: CompanyBackupModuleKey) => {
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const canConfirmRollback =
    Boolean(rollbackTarget) &&
    !isRollingBack &&
    confirmWord.trim().toUpperCase() === 'RESTORE' &&
    (rollbackScope === 'full' || selectedModules.length > 0);

  const handleConfirmRollback = async () => {
    if (!rollbackTarget || !canConfirmRollback) return;
    setIsRollingBack(true);
    setRollbackError(null);
    try {
      const modulesToRestore =
        rollbackScope === 'full' ? ALL_COMPANY_BACKUP_MODULES : selectedModules;
      await onExecuteRollback(rollbackTarget.payload, {
        modules: modulesToRestore,
        saveSafetyBackupFirst,
      });
      const restoredLabel = rollbackTarget.sourceLabel;
      setRollbackTarget(null);
      setNotice({
        type: 'success',
        message: `Rollback complete from ${restoredLabel}. All restored modules have been synced and recorded in your Company Change Log.`,
      });
    } catch (err) {
      setRollbackError(err instanceof Error ? err.message : 'Rollback failed. No data was lost.');
    } finally {
      setIsRollingBack(false);
    }
  };

  const latestBackup = backups[0] || null;

  return (
    <section
      id="company-admin-backups-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden"
    >
      {/* Card Header */}
      <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck className="w-3 h-3" />
              <span>3 Rolling Cloud Backups · Company-Isolated</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="w-3 h-3" />
              <span>
                {latestBackup
                  ? `Last backup: ${formatUkDateTime(latestBackup.createdAt)}`
                  : 'No backups recorded yet — auto-daily backup runs when signed in'}
              </span>
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Company Database Backups &amp; Rollback</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl">
            Every backup saves your full <strong className="text-slate-800 dark:text-slate-200">{companyName}</strong> database (Assets, PPM Regimes, Contractors, Callouts &amp; Reactive Jobs, Purchase Orders &amp; Budgets, Compliance Documents, Contractor Portal, Team Roster &amp; Change Log). Up to <strong className="text-slate-800 dark:text-slate-200">3 recent backups</strong> are kept so you can download a copy anytime or roll back safely if a mistake happens.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            disabled={isLoading || isCreating}
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            id="btn-create-company-backup-now"
            type="button"
            disabled={isCreating}
            onClick={() => void handleCreateNow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isCreating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{isCreating ? 'Creating Backup…' : 'Create Backup Now'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {notice && (
        <div
          className={`mx-5 mt-4 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-xs font-medium ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 Rolling Backup Slots */}
      <div className="p-5">
        {isLoading && backups.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Loading your 3 company backup slots…
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {slots.map((slot, index) => {
              const slotTitle = getBackupSlotLabel(index);
              if (!slot) {
                return (
                  <div
                    key={`empty-slot-${index}`}
                    className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/30 p-5 flex flex-col justify-between min-h-[210px]"
                  >
                    <div className="space-y-1.5">
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {slotTitle}
                      </span>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 pt-2">
                        Empty backup slot
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {index === 0
                          ? 'Click "Create Backup Now" to capture your first full company database snapshot immediately.'
                          : 'This slot will automatically fill on your next daily backup or manual snapshot.'}
                      </p>
                    </div>
                    <div className="pt-3 text-[10px] font-mono text-slate-400">
                      Ready · Strictly isolated to {companyName}
                    </div>
                  </div>
                );
              }

              const triggerMeta = getTriggerBadge(slot.trigger);
              const isDownloading = downloadingId === slot.id;
              const isPreparing = preparingRollbackId === slot.id;
              const c = slot.counts;

              return (
                <div
                  key={slot.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition ${
                    index === 0
                      ? 'bg-slate-50/70 dark:bg-slate-800/50 border-blue-200 dark:border-blue-800/80 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Slot Top Pills */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                          index === 0
                            ? 'bg-slate-900 text-white dark:bg-blue-700'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {slotTitle}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${triggerMeta.className}`}
                      >
                        {triggerMeta.label}
                      </span>
                    </div>

                    {/* Date, Author & Storage */}
                    <div className="space-y-0.5">
                      <div className="text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums">
                        {formatUkDateTime(slot.createdAt)}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">By {slot.createdBy}</span>
                        <span className="inline-flex items-center gap-1 font-mono shrink-0">
                          {slot.isLocalFallback || isDemoMode ? (
                            <HardDrive className="w-3 h-3 text-slate-400" />
                          ) : (
                            <Cloud className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          )}
                          <span>{formatBackupFileSize(slot.fileSizeBytes)}</span>
                        </span>
                      </div>
                    </div>

                    {/* Plain-English Record Summary Grid */}
                    <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Assets</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {c.assets}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">PPM Regimes</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {c.ppmRegimes}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Contractors</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {c.contractors}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">POs &amp; Budgets</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {c.purchaseOrders + c.costCodes}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Documents</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {c.documents}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Jobs &amp; Callouts</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {c.callouts + c.reactiveJobs}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Slot Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isDownloading || isPreparing}
                      onClick={() => void handleDownload(slot)}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-50"
                      title="Download full database JSON backup to your computer"
                    >
                      {isDownloading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      )}
                      <span>Download</span>
                    </button>

                    <button
                      type="button"
                      disabled={isDownloading || isPreparing}
                      onClick={() => void handleOpenRollbackForSlot(slot, index)}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-800 rounded-lg transition cursor-pointer disabled:opacity-50"
                      title="Preview differences and safely roll back to this backup"
                    >
                      {isPreparing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>Roll Back</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Expandable Footer: Restore from Downloaded Backup File */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowFileRestore((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Restore from a previously downloaded backup file (.json)</span>
            {showFileRestore ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showFileRestore && (
            <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Upload a downloaded Estates CAFM `.json` backup
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  We will validate the file, check its company ID, and show a full Before → After preview before restoring anything.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleUploadBackupFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Choose Backup File…</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Guarded Safe Rollback Confirmation Modal */}
      {rollbackTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <header className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-amber-300">
                    SAFE COMPANY ROLLBACK
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-white truncate">
                    Roll Back {companyName} Database
                  </h4>
                </div>
              </div>
              <button
                type="button"
                disabled={isRollingBack}
                onClick={() => setRollbackTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Restoring from: </span>
                  <strong className="text-slate-900 dark:text-white">{rollbackTarget.sourceLabel}</strong>
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  {formatBackupFileSize(rollbackTarget.payload.meta.fileSizeBytes)}
                </span>
              </div>

              {rollbackTarget.mismatchWarning && (
                <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Company Mismatch Detected</div>
                    <p className="mt-0.5">{rollbackTarget.mismatchWarning}</p>
                  </div>
                </div>
              )}

              {/* Scope Selector */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  What would you like to roll back?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRollbackScope('full');
                      setSelectedModules(ALL_COMPANY_BACKUP_MODULES);
                    }}
                    className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                      rollbackScope === 'full'
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">Full Company Rollback (Recommended)</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Restores all modules together so links between assets, PPMs &amp; POs stay consistent.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRollbackScope('selected')}
                    className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                      rollbackScope === 'selected'
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">Specific Modules Only</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Choose individual modules (e.g., restore Assets &amp; PPMs without touching today&apos;s Reactive Jobs).
                    </div>
                  </button>
                </div>

                {rollbackScope === 'selected' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {COMPANY_BACKUP_MODULES.map((mod) => {
                      const checked = selectedModules.includes(mod.key);
                      return (
                        <label
                          key={mod.key}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                            checked
                              ? 'bg-slate-50 dark:bg-slate-800/70 border-blue-300 dark:border-blue-700'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-75'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModule(mod.key)}
                            className="mt-0.5 accent-blue-600 cursor-pointer"
                          />
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {mod.label}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {mod.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Before -> After Comparison Table */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Before → After Record Preview
                </div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                        <th className="py-2 px-3">Database Module</th>
                        <th className="py-2 px-3 text-right">Current Live</th>
                        <th className="py-2 px-3 text-right">After Rollback</th>
                        <th className="py-2 px-3 text-right">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {diffRows.map((row) => (
                        <tr
                          key={row.label}
                          className={
                            row.changed ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''
                          }
                        >
                          <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">
                            {row.label}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {row.currentCount}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                            {row.backupCount}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-[11px] tabular-nums">
                            {row.delta === 0 ? (
                              <span className="text-slate-400">No change</span>
                            ) : row.delta > 0 ? (
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                +{row.delta}
                              </span>
                            ) : (
                              <span className="font-bold text-amber-700 dark:text-amber-400">
                                {row.delta}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pre-Rollback Safety Backup Toggle */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveSafetyBackupFirst}
                  onChange={(e) => setSaveSafetyBackupFirst(e.target.checked)}
                  className="mt-0.5 accent-emerald-600 cursor-pointer"
                />
                <div>
                  <div className="font-bold text-emerald-950 dark:text-emerald-200">
                    Save a Pre-Rollback Safety Backup first (Recommended)
                  </div>
                  <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                    Captures your current live database into Slot 1 before rolling back so you can undo this rollback if needed.
                  </div>
                </div>
              </label>

              {/* Guarded Confirmation Input */}
              <div className="space-y-1.5">
                <label
                  htmlFor="rollback-confirm-input"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  Type <code className="font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-rose-700 dark:text-rose-400">RESTORE</code> to confirm rollback:
                </label>
                <input
                  id="rollback-confirm-input"
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="Type RESTORE"
                  autoComplete="off"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white"
                />
              </div>

              {rollbackError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                  {rollbackError}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <footer className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={isRollingBack}
                onClick={() => setRollbackTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-company-rollback"
                type="button"
                disabled={!canConfirmRollback}
                onClick={() => void handleConfirmRollback()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isRollingBack ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>{isRollingBack ? 'Rolling Back Database…' : 'Confirm Rollback'}</span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
};
