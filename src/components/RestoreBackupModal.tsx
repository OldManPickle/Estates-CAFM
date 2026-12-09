import React, { useState, useEffect } from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { 
  CloudDownload, 
  AlertTriangle, 
  RotateCcw, 
  Cloud, 
  Database, 
  Check, 
  X, 
  Calendar, 
  Clock, 
  FileText, 
  Users, 
  ShieldAlert, 
  Loader2,
  ChevronDown,
  HardDrive,
  Sparkles,
  CalendarRange,
  Building2,
  Layers,
  Filter,
  History
} from 'lucide-react';
import { User } from 'firebase/auth';
import { BackupType, DatabaseSnapshot } from '../types';
import { fetchSnapshotsFromCloud } from '../firebase';
import { getStoredSnapshots } from '../utils/snapshotManager';

interface RestoreBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreSnapshot: (snapshot: DatabaseSnapshot) => void;
  onRestoreLiveCloud: () => Promise<void>;
  onResetToDefault: () => void;
  currentAssetsCount: number;
  currentContractorsCount: number;
  cloudAssetsCount: number;
  cloudContractorsCount: number;
  user: User | null;
}

export const RestoreBackupModal: React.FC<RestoreBackupModalProps> = ({
  isOpen,
  onClose,
  onRestoreSnapshot,
  onRestoreLiveCloud,
  onResetToDefault,
  currentAssetsCount,
  currentContractorsCount,
  cloudAssetsCount,
  cloudContractorsCount,
  user,
}) => {
  const [loadingBackups, setLoadingBackups] = useState<boolean>(true);
  const [snapshots, setSnapshots] = useState<DatabaseSnapshot[]>([]);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>('');
  const [selectedScopeFilter, setSelectedScopeFilter] = useState<'all' | BackupType>('all');
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [restoreActionType, setRestoreActionType] = useState<'snapshot' | 'live_cloud' | 'default' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Lock background window scrolling when modal is open
  useBodyScrollLock(isOpen);

  // Fetch available snapshots (Cloud and IndexedDB) on open
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingBackups(true);
    setErrorMessage(null);
    setIsRestoring(false);
    setRestoreActionType(null);

    const loadAllBackups = async () => {
      try {
        const local = await getStoredSnapshots();
        let cloudList: DatabaseSnapshot[] = [];

        try {
          const fetched = await fetchSnapshotsFromCloud();
          if (fetched && Array.isArray(fetched)) {
            cloudList = fetched;
          }
        } catch (cloudErr) {
          console.warn('Could not fetch cloud snapshots, using local snapshots:', cloudErr);
        }

        if (!isMounted) return;

        // Merge cloud and local snapshots by ID
        const map = new Map<string, DatabaseSnapshot>();
        cloudList.forEach((s) => map.set(s.id, s));
        local.forEach((s) => {
          if (!map.has(s.id)) map.set(s.id, s);
        });

        const sorted = Array.from(map.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        setSnapshots(sorted);
        if (sorted.length > 0) {
          setSelectedSnapshotId(sorted[0].id);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load snapshots:', err);
        setErrorMessage('Unable to load backup catalog. You can still reset to factory defaults.');
      } finally {
        if (isMounted) {
          setLoadingBackups(false);
        }
      }
    };

    loadAllBackups();

    return () => {
      isMounted = false;
    };
  }, [isOpen, user]);

  if (!isOpen) return null;

  // Filter snapshots based on selected category
  const filteredSnapshots = snapshots.filter((s) => {
    if (selectedScopeFilter === 'all') return true;
    const sScope =
      s.backupType ||
      (s.changeLogCount && !s.assetsCount && !s.ppmScheduleCount && !s.contractorsCount
        ? 'changelog'
        : s.ppmScheduleCount && !s.assetsCount
        ? 'ppm_schedule'
        : 'all');
    return sScope === selectedScopeFilter;
  });

  const selectedSnapshot =
    filteredSnapshots.find((s) => s.id === selectedSnapshotId) ||
    filteredSnapshots[0] ||
    snapshots.find((s) => s.id === selectedSnapshotId) ||
    snapshots[0] ||
    null;

  const snapshotScope = selectedSnapshot
    ? selectedSnapshot.backupType ||
      (selectedSnapshot.changeLogCount &&
      !selectedSnapshot.assetsCount &&
      !selectedSnapshot.ppmScheduleCount &&
      !selectedSnapshot.contractorsCount
        ? 'changelog'
        : selectedSnapshot.ppmScheduleCount && !selectedSnapshot.assetsCount
        ? 'ppm_schedule'
        : 'all')
    : 'all';

  const handleExecuteRestoreSnapshot = async () => {
    if (!selectedSnapshot) {
      setErrorMessage('Please select a valid backup snapshot to restore.');
      return;
    }
    setIsRestoring(true);
    setRestoreActionType('snapshot');
    setErrorMessage(null);

    try {
      onRestoreSnapshot(selectedSnapshot);
      onClose();
    } catch (err) {
      console.error('Snapshot restore error:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to restore selected snapshot.');
      setIsRestoring(false);
      setRestoreActionType(null);
    }
  };

  const handleExecuteLiveCloudRestore = async () => {
    setIsRestoring(true);
    setRestoreActionType('live_cloud');
    setErrorMessage(null);

    try {
      await onRestoreLiveCloud();
      onClose();
    } catch (err) {
      console.error('Live cloud sync error:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to synchronize with live cloud database.');
      setIsRestoring(false);
      setRestoreActionType(null);
    }
  };

  const handleExecuteDefaultReset = () => {
    setIsRestoring(true);
    setRestoreActionType('default');
    try {
      onResetToDefault();
      onClose();
    } catch (err) {
      console.error('Default reset error:', err);
      setErrorMessage('Failed to reset dataset to baseline defaults.');
      setIsRestoring(false);
      setRestoreActionType(null);
    }
  };

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return 'Unknown date';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div 
      id="restore-backup-modal-backdrop" 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-backup-modal-title"
    >
      <div 
        id="restore-backup-modal-container"
        className="bg-white rounded-xl shadow-2xl border-2 border-slate-300 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp text-slate-900"
      >
        {/* Modal Header */}
        <div className="bg-sky-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0 border-b border-sky-800">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-sky-800 rounded-lg text-sky-200">
              <CloudDownload className="w-5 h-5" />
            </div>
            <div>
              <h3 id="restore-backup-modal-title" className="text-sm sm:text-base font-black tracking-wide uppercase">
                Restore Database &amp; CAFM Register
              </h3>
              <p className="text-[11px] text-sky-200 font-medium">
                Restore from latest online cloud backups, PPM schedules, or live database
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="text-sky-200 hover:text-white p-1 rounded-lg hover:bg-sky-800 transition cursor-pointer"
            title="Close dialog"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 overscroll-contain">
          {/* Explicit User Warning Alert Box */}
          <div 
            id="restore-warning-banner"
            className="bg-amber-50/95 border-2 border-amber-400 rounded-xl p-4 flex items-start gap-3.5 shadow-xs"
          >
            <div className="p-2 bg-amber-500 text-white rounded-lg shrink-0 mt-0.5 shadow-2xs">
              <AlertTriangle className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="space-y-1">
              <h4 className="text-xs sm:text-sm font-black text-amber-950 uppercase tracking-wide">
                Warning: Restore to Cloud Backup or Target Dataset
              </h4>
              <p className="text-xs text-amber-900 font-medium leading-relaxed">
                {snapshotScope === 'ppm_schedule' ? (
                  <span>
                    Restoring a <strong className="font-bold text-purple-950 underline">PPM Schedule Backup</strong> updates maintenance frequencies, Next Service Dates, and contractor assignments on matching assets without erasing your asset register.
                  </span>
                ) : snapshotScope === 'contractors' ? (
                  <span>
                    Restoring a <strong className="font-bold text-amber-950 underline">Contractors Backup</strong> updates your vendor directory without altering assets or PPM schedules.
                  </span>
                ) : snapshotScope === 'changelog' ? (
                  <span>
                    Restoring a <strong className="font-bold text-indigo-950 underline">Change Log Backup</strong> restores recorded audit events without modifying assets, PPM schedules, or contractors.
                  </span>
                ) : (
                  <span>
                    Restoring a full backup will{' '}
                    <strong className="font-bold text-amber-950 underline decoration-amber-500">
                      overwrite your active register in browser memory
                    </strong>{' '}
                    with the records stored in the selected backup.
                  </span>
                )}
              </p>
              <div className="pt-1 flex items-center gap-3 text-[11px] font-bold text-amber-900">
                <span>Current Memory State:</span>
                <span className="bg-amber-100/90 text-amber-950 px-2 py-0.5 rounded border border-amber-300 font-mono">
                  {currentAssetsCount} registered assets
                </span>
                <span className="bg-amber-100/90 text-amber-950 px-2 py-0.5 rounded border border-amber-300 font-mono">
                  {currentContractorsCount} contractors
                </span>
              </div>
            </div>
          </div>

          {/* Error Message if any */}
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs font-bold text-red-800">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Main Option 1: Latest Online Backups */}
          <div className="border-2 border-sky-200 bg-sky-50/40 rounded-xl p-4 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded bg-sky-700 text-white">
                  <CloudDownload className="w-4 h-4" />
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-sky-950">
                  Option 1: Restore from Online Backup Catalog
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white px-2 py-0.5 rounded-full shadow-2xs">
                Recommended
              </span>
            </div>

            {/* Scope Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                <Filter className="w-3 h-3 text-sky-700" /> Filter:
              </span>
              <button
                type="button"
                onClick={() => setSelectedScopeFilter('all')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                  selectedScopeFilter === 'all'
                    ? 'bg-sky-800 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                All ({snapshots.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedScopeFilter('ppm_schedule')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                  selectedScopeFilter === 'ppm_schedule'
                    ? 'bg-purple-700 text-white shadow-2xs'
                    : 'bg-white border border-purple-200 text-purple-800 hover:bg-purple-50'
                }`}
              >
                PPM Schedule
              </button>
              <button
                type="button"
                onClick={() => setSelectedScopeFilter('assets')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                  selectedScopeFilter === 'assets'
                    ? 'bg-blue-700 text-white shadow-2xs'
                    : 'bg-white border border-blue-200 text-blue-800 hover:bg-blue-50'
                }`}
              >
                Asset List
              </button>
              <button
                type="button"
                onClick={() => setSelectedScopeFilter('contractors')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                  selectedScopeFilter === 'contractors'
                    ? 'bg-amber-700 text-white shadow-2xs'
                    : 'bg-white border border-amber-200 text-amber-800 hover:bg-amber-50'
                }`}
              >
                Contractors
              </button>
              <button
                type="button"
                onClick={() => setSelectedScopeFilter('changelog')}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                  selectedScopeFilter === 'changelog'
                    ? 'bg-indigo-700 text-white shadow-2xs'
                    : 'bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-50'
                }`}
              >
                Change Log
              </button>
            </div>

            {loadingBackups ? (
              <div className="p-6 flex flex-col items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
                <span className="text-xs font-bold">Scanning cloud and local repositories for latest backups...</span>
              </div>
            ) : filteredSnapshots.length > 0 && selectedSnapshot ? (
              <div className="space-y-3">
                {/* Snapshot Selector if multiple snapshots exist */}
                <div>
                  <label 
                    htmlFor="backup-snapshot-select" 
                    className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1"
                  >
                    Select Online Backup Version ({filteredSnapshots.length} Available):
                  </label>
                  <div className="relative">
                    <select
                      id="backup-snapshot-select"
                      value={selectedSnapshot.id}
                      onChange={(e) => setSelectedSnapshotId(e.target.value)}
                      disabled={isRestoring}
                      className="w-full bg-white border-2 border-sky-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 pr-8 shadow-2xs focus:outline-hidden focus:border-sky-600 cursor-pointer"
                    >
                      {filteredSnapshots.map((s, idx) => {
                        const sScope =
                          s.backupType ||
                          (s.changeLogCount && !s.assetsCount && !s.ppmScheduleCount && !s.contractorsCount
                            ? 'changelog'
                            : s.ppmScheduleCount && !s.assetsCount
                            ? 'ppm_schedule'
                            : 'all');
                        const scopeBadge =
                          sScope === 'ppm_schedule'
                            ? '[PPM SCHEDULE]'
                            : sScope === 'contractors'
                            ? '[CONTRACTORS]'
                            : sScope === 'assets'
                            ? '[ASSET LIST]'
                            : sScope === 'changelog'
                            ? '[CHANGE LOG]'
                            : '[FULL]';
                        const countText =
                          sScope === 'ppm_schedule'
                            ? `${s.ppmScheduleCount || s.ppmScheduleItems?.length || 0} tasks`
                            : sScope === 'contractors'
                            ? `${s.contractorsCount} vendors`
                            : sScope === 'changelog'
                            ? `${s.changeLogCount ?? s.changeLogEntries?.length ?? 0} events`
                            : `${s.assetsCount} assets`;

                        return (
                          <option key={s.id} value={s.id}>
                            {idx === 0 ? '★ [LATEST] ' : ''}{scopeBadge} {s.fileName} — {formatDateTime(s.createdAt)} ({countText})
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Selected Snapshot Details Card */}
                <div className="bg-white border-2 border-sky-200/90 rounded-lg p-3.5 space-y-2 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-sky-700 shrink-0" />
                        <span className="font-mono font-black text-xs text-sky-950">
                          {selectedSnapshot.fileName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                        Snapshot ID: {selectedSnapshot.id}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {snapshotScope === 'ppm_schedule' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-200">
                          PPM Schedule Only
                        </span>
                      ) : snapshotScope === 'contractors' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                          Contractors Only
                        </span>
                      ) : snapshotScope === 'assets' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">
                          Asset List Only
                        </span>
                      ) : snapshotScope === 'changelog' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200">
                          Change Log Only
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
                          Full CAFM Database
                        </span>
                      )}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-200">
                        {selectedSnapshot.target === 'firestore_cloud' ? 'Cloud Firestore DB' : 'IndexedDB Backup'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100 text-xs">
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">Created</span>
                      <span className="font-bold text-slate-800 text-[11px]">
                        {formatDateTime(selectedSnapshot.createdAt)}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">
                        {snapshotScope === 'ppm_schedule' ? 'PPM Tasks' : snapshotScope === 'changelog' ? 'Audit Events' : 'Assets Scope'}
                      </span>
                      <span className="font-bold text-slate-900 font-mono text-[11px]">
                        {snapshotScope === 'ppm_schedule'
                          ? `${selectedSnapshot.ppmScheduleCount || selectedSnapshot.ppmScheduleItems?.length || 0} Tasks`
                          : snapshotScope === 'changelog'
                          ? `${selectedSnapshot.changeLogCount ?? selectedSnapshot.changeLogEntries?.length ?? 0} Events`
                          : `${selectedSnapshot.assetsCount} Records`}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">Contractors</span>
                      <span className="font-bold text-slate-900 font-mono text-[11px]">
                        {selectedSnapshot.contractorsCount} Companies
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">Triggered By</span>
                      <span className="font-bold text-slate-800 text-[11px] truncate block" title={selectedSnapshot.triggeredBy}>
                        {selectedSnapshot.triggeredBy || 'System Daily'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Primary Action Button */}
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    id="btn-confirm-restore-snapshot"
                    onClick={handleExecuteRestoreSnapshot}
                    disabled={isRestoring}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isRestoring && restoreActionType === 'snapshot' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Restoring Backup Data...</span>
                      </>
                    ) : (
                      <>
                        <CloudDownload className="w-4 h-4 stroke-[2.5]" />
                        <span>
                          {snapshotScope === 'ppm_schedule'
                            ? 'Restore PPM Schedule Only'
                            : snapshotScope === 'contractors'
                            ? 'Restore Contractors Only'
                            : snapshotScope === 'changelog'
                            ? 'Restore Change Log Only'
                            : 'Restore from Online Backup'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg p-3 text-center space-y-1">
                <p className="text-xs font-bold text-slate-800">
                  No backups found for the selected scope filter.
                </p>
                <p className="text-[11px] text-slate-500">
                  Try choosing "All" or create a backup from the Database Backups &amp; Cloud Sync modal.
                </p>
              </div>
            )}
          </div>

          {/* Option 2: Live Cloud Sync Pull */}
          <div className="border border-slate-200 bg-white rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded bg-slate-700 text-white">
                  <Cloud className="w-4 h-4" />
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Option 2: Pull Current Live Cloud Database State
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 font-mono">
                {cloudAssetsCount} Cloud Assets • {cloudContractorsCount} Vendors
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              If other team members have updated the database or if you are switching devices, pull the latest documents directly from the live Firestore database.
            </p>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleExecuteLiveCloudRestore}
                disabled={isRestoring || !user}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                {isRestoring && restoreActionType === 'live_cloud' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Synchronizing...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Pull Live Cloud State</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Option 3: Reset to Baseline Factory Defaults */}
          <div className="border border-red-200 bg-red-50/30 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-1 rounded bg-red-700 text-white">
                  <RotateCcw className="w-4 h-4" />
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-red-950">
                  Option 3: Reset to Goodenough College Baseline Defaults
                </span>
              </div>
              <span className="text-[10px] font-bold text-red-700 font-mono">
                Factory Baseline
              </span>
            </div>
            <p className="text-xs text-red-900/80 leading-relaxed">
              Resets all assets and contractors to the initial Goodenough College demo dataset (232 SFG20/BSRIA assets). All local changes will be replaced.
            </p>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleExecuteDefaultReset}
                disabled={isRestoring}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                {isRestoring && restoreActionType === 'default' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Resetting...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset to Baseline Dataset</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-slate-400" />
            <span>Point-in-time recovery &bull; Goodenough College CAFM</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="px-4 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
