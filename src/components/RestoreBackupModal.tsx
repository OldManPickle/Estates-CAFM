import React, { useState, useEffect, useMemo } from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  CloudDownload,
  AlertTriangle,
  RotateCcw,
  Cloud,
  Database,
  X,
  FileText,
  Users,
  ShieldAlert,
  Loader2,
  ChevronDown,
  Building2,
  Layers,
  History,
  PhoneCall,
  ClipboardList,
  UserCog,
  Lock,
  Check,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { BackupSectionKey, DatabaseSnapshot } from '../types';
import { fetchSnapshotsFromCloud } from '../firebase';
import {
  BACKUP_SECTIONS,
  BACKUP_SECTION_MAP,
  buildCombinedLatestSnapshot,
  getAvailableSectionsInSnapshot,
  getBackupScopeLabel,
  getSnapshotSectionRecordCount,
  getStoredSnapshots,
  normalizeBackupScope,
} from '../utils/snapshotManager';

interface RestoreBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreSnapshot: (snapshot: DatabaseSnapshot, selectedSections?: BackupSectionKey[]) => void;
  onRestoreLiveCloud: () => Promise<void>;
  onResetToDefault: () => void;
  currentAssetsCount: number;
  currentComplianceCount: number;
  currentContractorsCount: number;
  currentCalloutsCount: number;
  currentPersonalJobsCount: number;
  currentChangeLogsCount: number;
  currentUsersCount: number;
  cloudAssetsCount: number;
  cloudContractorsCount: number;
  cloudCalloutsCount: number;
  user: User | null;
  isAdmin: boolean;
}

const COMBINED_LATEST_ID = '__combined_latest_all__';

const getSectionIcon = (section: BackupSectionKey) => {
  switch (section) {
    case 'register':
      return Building2;
    case 'compliance_risk':
      return ShieldAlert;
    case 'contractors':
      return Users;
    case 'callouts':
      return PhoneCall;
    case 'my_jobs':
      return ClipboardList;
    case 'changelog':
      return History;
    case 'users':
      return UserCog;
  }
};

export const RestoreBackupModal: React.FC<RestoreBackupModalProps> = ({
  isOpen,
  onClose,
  onRestoreSnapshot,
  onRestoreLiveCloud,
  onResetToDefault,
  currentAssetsCount,
  currentComplianceCount,
  currentContractorsCount,
  currentCalloutsCount,
  currentPersonalJobsCount,
  currentChangeLogsCount,
  currentUsersCount,
  cloudAssetsCount,
  cloudContractorsCount,
  cloudCalloutsCount,
  user,
  isAdmin,
}) => {
  const [loadingBackups, setLoadingBackups] = useState<boolean>(true);
  const [snapshots, setSnapshots] = useState<DatabaseSnapshot[]>([]);
  const [restoreMode, setRestoreMode] = useState<'individual' | 'all'>('individual');
  const [selectedSection, setSelectedSection] = useState<BackupSectionKey>('register');
  const [selectedIndividualSnapId, setSelectedIndividualSnapId] = useState<string>('');
  const [selectedAllSnapId, setSelectedAllSnapId] = useState<string>(COMBINED_LATEST_ID);
  const [checkedSections, setCheckedSections] = useState<BackupSectionKey[]>([]);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [restoreActionType, setRestoreActionType] = useState<'snapshot' | 'live_cloud' | 'default' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const ownerUid = user?.uid || null;

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isAdmin && selectedSection === 'users') {
      setSelectedSection('register');
    }
  }, [isAdmin, selectedSection]);

  // Fetch available snapshots (Cloud + IndexedDB) scoped to user visibility
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoadingBackups(true);
    setErrorMessage(null);
    setIsRestoring(false);
    setRestoreActionType(null);

    const loadAllBackups = async () => {
      try {
        const local = await getStoredSnapshots({ ownerUid, isAdmin });
        let cloudList: DatabaseSnapshot[] = [];

        if (user) {
          try {
            const fetched = await fetchSnapshotsFromCloud({ ownerUid: user.uid, isAdmin });
            if (Array.isArray(fetched)) {
              cloudList = fetched;
            }
          } catch (cloudErr) {
            console.warn('Could not fetch cloud snapshots, using local snapshots:', cloudErr);
          }
        }

        if (!isMounted) return;

        const map = new Map<string, DatabaseSnapshot>();
        cloudList.forEach((s) => map.set(s.id, s));
        local.forEach((s) => {
          if (!map.has(s.id)) map.set(s.id, s);
        });

        const sorted = Array.from(map.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        setSnapshots(sorted);
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load snapshots:', err);
        setErrorMessage('Unable to load backup catalog. You can still pull live cloud data or reset to baseline defaults.');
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
  }, [isOpen, user?.uid, isAdmin]);

  // Backups containing the currently selected individual section
  const matchingIndividualSnapshots = useMemo(() => {
    return snapshots.filter((snap) => {
      const avail = getAvailableSectionsInSnapshot(snap, { isAdmin, ownerUid });
      return avail.includes(selectedSection);
    });
  }, [snapshots, selectedSection, isAdmin, ownerUid]);

  // Keep selected individual snapshot ID synced to available list
  useEffect(() => {
    if (matchingIndividualSnapshots.length === 0) {
      setSelectedIndividualSnapId('');
    } else if (!matchingIndividualSnapshots.some((s) => s.id === selectedIndividualSnapId)) {
      setSelectedIndividualSnapId(matchingIndividualSnapshots[0].id);
    }
  }, [matchingIndividualSnapshots, selectedIndividualSnapId]);

  const activeIndividualSnapshot =
    matchingIndividualSnapshots.find((s) => s.id === selectedIndividualSnapId) ||
    matchingIndividualSnapshots[0] ||
    null;

  // All-Sections mode candidates: Combined Latest + any explicit 'all' / multi-section backups
  const combinedLatest = useMemo(
    () => buildCombinedLatestSnapshot(snapshots, { ownerUid, isAdmin }),
    [snapshots, ownerUid, isAdmin]
  );

  const fullSnapshots = useMemo(() => {
    return snapshots.filter((snap) => {
      const scope = normalizeBackupScope(snap);
      if (scope === 'all') return true;
      return getAvailableSectionsInSnapshot(snap, { isAdmin, ownerUid }).length > 1;
    });
  }, [snapshots, isAdmin, ownerUid]);

  const activeAllSnapshot: DatabaseSnapshot | null = useMemo(() => {
    if (selectedAllSnapId === COMBINED_LATEST_ID) {
      return combinedLatest.snapshot;
    }
    return fullSnapshots.find((s) => s.id === selectedAllSnapId) || combinedLatest.snapshot || fullSnapshots[0] || null;
  }, [selectedAllSnapId, combinedLatest.snapshot, fullSnapshots]);

  const allModeAvailableSections = useMemo(() => {
    if (!activeAllSnapshot) return [] as BackupSectionKey[];
    return getAvailableSectionsInSnapshot(activeAllSnapshot, { isAdmin, ownerUid });
  }, [activeAllSnapshot, isAdmin, ownerUid]);

  // Default all available sections to checked whenever the All snapshot changes
  useEffect(() => {
    setCheckedSections(allModeAvailableSections);
  }, [activeAllSnapshot?.id, allModeAvailableSections.join(',')]);

  if (!isOpen) return null;

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return 'Unknown date';
    try {
      return new Date(isoString).toLocaleDateString('en-GB', {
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

  const getCurrentCount = (sec: BackupSectionKey): number => {
    switch (sec) {
      case 'register':
        return currentAssetsCount;
      case 'compliance_risk':
        return currentComplianceCount;
      case 'contractors':
        return currentContractorsCount;
      case 'callouts':
        return currentCalloutsCount;
      case 'my_jobs':
        return currentPersonalJobsCount;
      case 'changelog':
        return currentChangeLogsCount;
      case 'users':
        return currentUsersCount;
    }
  };

  const toggleCheckedSection = (sec: BackupSectionKey) => {
    setCheckedSections((prev) =>
      prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]
    );
  };

  const handleExecuteRestore = () => {
    setErrorMessage(null);
    setIsRestoring(true);
    setRestoreActionType('snapshot');

    try {
      if (restoreMode === 'individual') {
        if (!activeIndividualSnapshot) {
          throw new Error(`No backup found containing ${BACKUP_SECTION_MAP[selectedSection].label}.`);
        }
        onRestoreSnapshot(activeIndividualSnapshot, [selectedSection]);
        onClose();
        return;
      }

      if (!activeAllSnapshot || checkedSections.length === 0) {
        throw new Error('Select at least one section to restore.');
      }
      onRestoreSnapshot(activeAllSnapshot, checkedSections);
      onClose();
    } catch (err) {
      console.error('Snapshot restore error:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to restore selected backup.');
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
      const msg = err instanceof Error ? err.message : 'Failed to synchronize with live cloud database.';
      if (!msg.toLowerCase().includes('quota')) {
        console.error('Live cloud sync error:', err);
      }
      setErrorMessage(msg);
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

  return (
    <SlideOverDrawer
      id="restore-backup-modal-backdrop"
      panelId="restore-backup-modal-container"
      size="2xl"
      closeOnBackdropClick={!isRestoring}
      closeOnEscape={!isRestoring}
      lockBodyScroll={false}
      ariaLabelledBy="restore-backup-modal-title"
      panelClassName="text-slate-900 dark:text-slate-100"
      onClose={onClose}
    >
        {/* Unified Dark Drawer Header */}
        <header className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-slate-900 dark:bg-slate-950 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-600/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
              <CloudDownload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                <span className="text-amber-300 font-semibold">DISASTER RECOVERY</span>
                <span className="text-slate-600">·</span>
                <span>SELECTIVE OR FULL RESTORE</span>
              </div>
              <h2 id="restore-backup-modal-title" className="text-base font-bold tracking-tight text-white leading-snug">
                Restore Backup
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Close"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 overscroll-contain flex-1">
          {/* Concise Warning Notice */}
          <div
            id="restore-warning-banner"
            className="p-3.5 rounded-lg border border-amber-300/80 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 flex items-start gap-3"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 dark:text-amber-200 space-y-1">
              <p className="font-semibold">
                {restoreMode === 'individual'
                  ? `Targeted restore: only ${BACKUP_SECTION_MAP[selectedSection].label} will be replaced.`
                  : `Multi-section restore: ${checkedSections.length} selected section${checkedSections.length === 1 ? '' : 's'} will overwrite active records.`}
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300/90 font-mono tabular-nums">
                Active state: {currentAssetsCount} assets · {currentContractorsCount} contractors · {currentCalloutsCount} callouts · {currentPersonalJobsCount} private jobs
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 flex items-center gap-2 text-xs font-medium text-red-800 dark:text-red-200">
              <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Option 1: Restore from Saved Backups (Individual vs All) */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 bg-white dark:bg-slate-900">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Option 1: Restore from Backup Repository
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between restoring a single section or all sections together.
                </p>
              </div>

              {/* Segmented Individual vs All Mode Toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 self-start sm:self-auto shrink-0">
                <button
                  id="btn-restore-mode-individual"
                  type="button"
                  onClick={() => setRestoreMode('individual')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    restoreMode === 'individual'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Individual Section
                </button>
                <button
                  id="btn-restore-mode-all"
                  type="button"
                  onClick={() => setRestoreMode('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    restoreMode === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  All Sections
                </button>
              </div>
            </div>

            {loadingBackups ? (
              <div className="p-8 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                <span className="text-xs">Loading cloud and local backups...</span>
              </div>
            ) : restoreMode === 'individual' ? (
              <div className="space-y-4">
                {/* 7 Section Picker Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BACKUP_SECTIONS.map((sec) => {
                    const Icon = getSectionIcon(sec.key);
                    const isLockedAdmin = Boolean(sec.adminOnly && !isAdmin);
                    const availableCount = snapshots.filter((snap) =>
                      getAvailableSectionsInSnapshot(snap, { isAdmin, ownerUid }).includes(sec.key)
                    ).length;
                    const isSelected = selectedSection === sec.key;

                    return (
                      <button
                        key={sec.key}
                        type="button"
                        disabled={isLockedAdmin}
                        onClick={() => setSelectedSection(sec.key)}
                        className={`p-2.5 rounded-lg border text-left transition flex flex-col gap-1.5 ${
                          isLockedAdmin
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 opacity-50 cursor-not-allowed'
                            : isSelected
                            ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 cursor-pointer'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon
                            className={`w-4 h-4 ${
                              isSelected ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          {sec.privatePerUser && <Lock className="w-3 h-3 text-slate-400" />}
                          {sec.adminOnly && <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                            {sec.shortLabel}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                            {isLockedAdmin ? 'Admin only' : `${availableCount} backup${availableCount === 1 ? '' : 's'}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Backup Version Selector for Chosen Section */}
                {activeIndividualSnapshot ? (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="individual-backup-select"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Backup version for {BACKUP_SECTION_MAP[selectedSection].label} ({matchingIndividualSnapshots.length} available)
                      </label>
                      <div className="relative">
                        <select
                          id="individual-backup-select"
                          value={activeIndividualSnapshot.id}
                          onChange={(e) => setSelectedIndividualSnapId(e.target.value)}
                          disabled={isRestoring}
                          className="w-full appearance-none bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 pr-9 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-blue-600 cursor-pointer"
                        >
                          {matchingIndividualSnapshots.map((s, idx) => {
                            const recCount = getSnapshotSectionRecordCount(s, selectedSection);
                            return (
                              <option key={s.id} value={s.id}>
                                {idx === 0 ? '[Latest] ' : ''}[{getBackupScopeLabel(normalizeBackupScope(s))}] {s.fileName} — {formatDateTime(s.createdAt)} ({recCount} records)
                              </option>
                            );
                          })}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                        <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                          {activeIndividualSnapshot.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span>
                          Backup: {getSnapshotSectionRecordCount(activeIndividualSnapshot, selectedSection)} records
                        </span>
                        <span>·</span>
                        <span>Current: {getCurrentCount(selectedSection)}</span>
                      </div>
                    </div>

                    {selectedSection === 'my_jobs' && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>My Jobs restores privately to your account only and is excluded from the shared Change Log.</span>
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        id="btn-confirm-restore-snapshot"
                        onClick={handleExecuteRestore}
                        disabled={isRestoring}
                        className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-2 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {isRestoring && restoreActionType === 'snapshot' ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Restoring...</span>
                          </>
                        ) : (
                          <>
                            <CloudDownload className="w-4 h-4" />
                            <span>Restore {BACKUP_SECTION_MAP[selectedSection].label} Only</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      No backup found for {BACKUP_SECTION_MAP[selectedSection].label}.
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Create a backup from Cloud Backups &amp; Data Sync or select another section.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* ALL SECTIONS (OR CHERRY-PICK) MODE */
              <div className="space-y-4">
                {activeAllSnapshot ? (
                  <>
                    <div>
                      <label
                        htmlFor="all-backup-select"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Choose backup source
                      </label>
                      <div className="relative">
                        <select
                          id="all-backup-select"
                          value={selectedAllSnapId}
                          onChange={(e) => setSelectedAllSnapId(e.target.value)}
                          disabled={isRestoring}
                          className="w-full appearance-none bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 pr-9 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-blue-600 cursor-pointer"
                        >
                          {combinedLatest.snapshot && (
                            <option value={COMBINED_LATEST_ID}>
                              ★ Latest Combined (newest backup for each of {combinedLatest.snapshot.includedSections?.length || 0} available sections)
                            </option>
                          )}
                          {fullSnapshots.map((s) => (
                            <option key={s.id} value={s.id}>
                              [All Sections] {s.fileName} — {formatDateTime(s.createdAt)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    {/* Interactive Checkboxes to Restore All or Cherry-Pick */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          Sections included ({checkedSections.length}/{allModeAvailableSections.length} selected)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCheckedSections(allModeAvailableSections)}
                            className="text-blue-700 dark:text-blue-400 hover:underline font-medium cursor-pointer"
                          >
                            Select All
                          </button>
                          <span className="text-slate-300 dark:text-slate-700">|</span>
                          <button
                            type="button"
                            onClick={() => setCheckedSections([])}
                            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
                        {allModeAvailableSections.map((secKey) => {
                          const meta = BACKUP_SECTION_MAP[secKey];
                          const checked = checkedSections.includes(secKey);
                          const count = getSnapshotSectionRecordCount(activeAllSnapshot, secKey);
                          const sourceSnap =
                            selectedAllSnapId === COMBINED_LATEST_ID
                              ? combinedLatest.sourcesBySection[secKey]
                              : activeAllSnapshot;

                          return (
                            <label
                              key={secKey}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCheckedSection(secKey)}
                                  className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                                />
                                <div className="min-w-0">
                                  <span className="text-xs font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                                    {meta.label}
                                    {meta.privatePerUser && (
                                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                                        (Private)
                                      </span>
                                    )}
                                    {meta.adminOnly && (
                                      <span className="text-[11px] text-amber-700 dark:text-amber-400 font-normal">
                                        (Admin)
                                      </span>
                                    )}
                                  </span>
                                  {sourceSnap && (
                                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 block truncate">
                                      {formatDateTime(sourceSnap.createdAt)}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                                {count} records
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        id="btn-confirm-restore-all"
                        onClick={handleExecuteRestore}
                        disabled={isRestoring || checkedSections.length === 0}
                        className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-2 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {isRestoring && restoreActionType === 'snapshot' ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Restoring...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>
                              {checkedSections.length === allModeAvailableSections.length
                                ? `Restore All (${checkedSections.length} Sections)`
                                : `Restore Selected (${checkedSections.length})`}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      No saved backups available yet.
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Open Cloud Backups &amp; Data Sync to create your first section or full backup.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Option 2: Pull Live Cloud Database State */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Option 2: Pull Live Cloud Database
                </h4>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Refresh all sections directly from Firebase Firestore ({cloudAssetsCount} assets · {cloudContractorsCount} contractors · {cloudCalloutsCount} callouts).
              </p>
            </div>
            <button
              type="button"
              onClick={handleExecuteLiveCloudRestore}
              disabled={isRestoring || !user}
              className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 self-end sm:self-center"
            >
              {isRestoring && restoreActionType === 'live_cloud' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Pulling...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Pull Live Cloud</span>
                </>
              )}
            </button>
          </section>

          {/* Option 3: Reset to Baseline Defaults */}
          <section className="border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-red-600 dark:text-red-400" />
                <h4 className="text-sm font-semibold text-red-900 dark:text-red-200">
                  Option 3: Reset to Baseline Defaults
                </h4>
              </div>
              <p className="text-xs text-red-800/80 dark:text-red-300/80">
                Resets the Estates CAFM register and contractors directory back to the default baseline dataset.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExecuteDefaultReset}
              disabled={isRestoring}
              className="px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 self-end sm:self-center"
            >
              {isRestoring && restoreActionType === 'default' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Resetting...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Baseline</span>
                </>
              )}
            </button>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            <span>Estates CAFM · Point-in-time recovery</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            Cancel
          </button>
        </div>
    </SlideOverDrawer>
  );
};
