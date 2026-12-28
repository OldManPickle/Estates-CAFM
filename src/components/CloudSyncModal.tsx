import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  Cloud,
  CheckCircle2,
  AlertCircle,
  Database,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  LogOut,
  LogIn,
  X,
  ShieldCheck,
  Calendar,
  HardDrive,
  Trash2,
  RotateCcw,
  Upload,
  ArrowDownToLine,
  Check,
  Layers,
  AlertTriangle,
  Users,
  ShieldAlert,
  Building2,
  PhoneCall,
  ClipboardList,
  History,
  UserCog,
  Lock,
  AlertOctagon,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { getUserDisplayName, getUserRoleLabel } from '../utils/userAuth';
import {
  AssetItem,
  BackupSectionKey,
  CalloutRecord,
  ContractorSupplier,
  DatabaseSnapshot,
  ManagedTeamMember,
  PersonalJob,
  SessionChangeLogEntry,
  SnapshotTarget,
} from '../types';
import {
  BACKUP_SECTIONS,
  BACKUP_SECTION_MAP,
  formatDateForFileName,
  generateSnapshotFileName,
  getAvailableSectionsInSnapshot,
  getBackupScopeLabel,
  getSnapshotSectionRecordCount,
  getSnapshotSummaryText,
  normalizeBackupScope,
  buildCombinedLatestSnapshot,
  triggerDatabaseSnapshot,
  downloadSnapshotJsonFile,
  getStoredSnapshots,
  deleteSnapshotFromBrowserStorage,
  clearAllStoredSnapshots,
  isAutoSnapshotEnabled,
  setAutoSnapshotEnabled,
  isAutoPurgeEnabled,
  setAutoPurgeEnabled,
  purgeOldSnapshots,
  AUTO_PURGE_RETENTION_LIMIT,
  getLastAutoSnapshotDate,
  validateSnapshotData,
} from '../utils/snapshotManager';
import { saveSnapshotToCloud, fetchSnapshotsFromCloud, deleteSnapshotFromCloud } from '../firebase';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  cloudSyncStatus: 'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded';
  cloudAssetsCount: number;
  localAssetsCount: number;
  cloudContractorsCount: number;
  localContractorsCount: number;
  cloudPpmCount: number;
  localPpmCount: number;
  cloudCalloutsCount: number;
  cloudPersonalJobsCount: number;
  cloudChangeLogsCount?: number;
  cloudUsersCount: number;
  lastCloudSyncTime: Date | null;
  errorMessage?: string | null;
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  personalJobs: PersonalJob[];
  changeLogs: SessionChangeLogEntry[];
  teamMembers: ManagedTeamMember[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPushToCloud: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
  onPushPpmToCloud: () => Promise<void>;
  onPullPpmFromCloud: () => Promise<void>;
  onPushAssetsToCloud: () => Promise<void>;
  onPullAssetsFromCloud: () => Promise<void>;
  onPushContractorsToCloud: () => Promise<void>;
  onPullContractorsFromCloud: () => Promise<void>;
  onPushCalloutsToCloud: () => Promise<void>;
  onPullCalloutsFromCloud: () => Promise<void>;
  onPushPersonalJobsToCloud: () => Promise<void>;
  onPullPersonalJobsFromCloud: () => Promise<void>;
  onPushChangeLogsToCloud?: () => Promise<void>;
  onPullChangeLogsFromCloud?: () => Promise<void>;
  onPushUsersToCloud: () => Promise<void>;
  onPullUsersFromCloud: () => Promise<void>;
  onRestoreSnapshot: (snapshot: DatabaseSnapshot, selectedSections?: BackupSectionKey[]) => void;
  onPurgeAll?: () => Promise<{ onlinePurged: boolean; countSummary: string }>;
}

type HistoryFilterOption = 'everything' | 'all' | BackupSectionKey;

const getSectionIcon = (section: 'all' | BackupSectionKey) => {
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
    default:
      return Layers;
  }
};

const formatDateTime = (iso?: string) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const formatBytes = (bytes?: number) => {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  user,
  isAdmin,
  cloudSyncStatus,
  cloudAssetsCount,
  localAssetsCount,
  cloudContractorsCount,
  localContractorsCount,
  cloudPpmCount,
  localPpmCount,
  cloudCalloutsCount,
  cloudPersonalJobsCount,
  cloudChangeLogsCount = 0,
  cloudUsersCount,
  lastCloudSyncTime,
  errorMessage,
  assets,
  contractors,
  callouts,
  personalJobs,
  changeLogs,
  teamMembers,
  onSignIn,
  onSignOut,
  onPushToCloud,
  onPullFromCloud,
  onPushPpmToCloud,
  onPullPpmFromCloud,
  onPushAssetsToCloud,
  onPullAssetsFromCloud,
  onPushContractorsToCloud,
  onPullContractorsFromCloud,
  onPushCalloutsToCloud,
  onPullCalloutsFromCloud,
  onPushPersonalJobsToCloud,
  onPullPersonalJobsFromCloud,
  onPushChangeLogsToCloud,
  onPullChangeLogsFromCloud,
  onPushUsersToCloud,
  onPullUsersFromCloud,
  onRestoreSnapshot,
  onPurgeAll,
}) => {
  const [activeTab, setActiveTab] = useState<'snapshots' | 'cloud_sync'>('snapshots');
  const [selectedBackupScope, setSelectedBackupScope] = useState<'all' | BackupSectionKey>('register');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterOption>('everything');

  // Sync loading states keyed by section + 'all'
  const [syncingAction, setSyncingAction] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Snapshot repository states
  const [storedSnapshots, setStoredSnapshots] = useState<DatabaseSnapshot[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [snapshotTargetActive, setSnapshotTargetActive] = useState<SnapshotTarget | null>(null);
  const [autoSnapshotSetting, setAutoSnapshotSetting] = useState<boolean>(() => isAutoSnapshotEnabled());
  const [autoPurgeSetting, setAutoPurgeSetting] = useState<boolean>(() => isAutoPurgeEnabled());
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);

  // Selective restore sub-modal state
  const [restoreConfirmSnapshot, setRestoreConfirmSnapshot] = useState<DatabaseSnapshot | null>(null);
  const [restoreSelectedSections, setRestoreSelectedSections] = useState<BackupSectionKey[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // System Purge states
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false);
  const [purgeConfirmInput, setPurgeConfirmInput] = useState('');
  const [isPurging, setIsPurging] = useState(false);

  const ownerUid = user?.uid || null;
  const ownerDisplayName = user ? getUserDisplayName(user) : 'Estates Staff';

  const myOwnedJobsCount = useMemo(
    () => (ownerUid ? personalJobs.filter((j) => j.ownerUid === ownerUid).length : 0),
    [personalJobs, ownerUid]
  );

  // Keep selected backup scope valid if admin privileges change
  useEffect(() => {
    if (!isAdmin && selectedBackupScope === 'users') {
      setSelectedBackupScope('register');
    }
    if (!isAdmin && historyFilter === 'users') {
      setHistoryFilter('everything');
    }
  }, [isAdmin, selectedBackupScope, historyFilter]);

  const refreshSnapshots = async () => {
    setIsLoadingSnapshots(true);
    try {
      const local = await getStoredSnapshots({ ownerUid, isAdmin });
      if (user) {
        try {
          const cloudSnaps = await fetchSnapshotsFromCloud({ ownerUid: user.uid, isAdmin });
          const map = new Map<string, DatabaseSnapshot>();
          cloudSnaps.forEach((s) => map.set(s.id, s));
          local.forEach((s) => {
            if (!map.has(s.id)) map.set(s.id, s);
          });
          setStoredSnapshots(
            Array.from(map.values()).sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )
          );
          return;
        } catch (err) {
          console.warn('Could not fetch cloud snapshots, falling back to local:', err);
        }
      }
      setStoredSnapshots(local);
    } finally {
      setIsLoadingSnapshots(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshSnapshots();
      setAutoSnapshotSetting(isAutoSnapshotEnabled());
      setAutoPurgeSetting(isAutoPurgeEnabled());
      setConfirmClearLocal(false);
    }
  }, [isOpen, user?.uid, isAdmin]);

  const combinedLatestResult = useMemo(
    () => buildCombinedLatestSnapshot(storedSnapshots, { ownerUid, isAdmin }),
    [storedSnapshots, ownerUid, isAdmin]
  );

  const filteredSnapshots = useMemo(() => {
    if (historyFilter === 'everything') return storedSnapshots;
    return storedSnapshots.filter((snap) => normalizeBackupScope(snap) === historyFilter);
  }, [storedSnapshots, historyFilter]);

  const todayStr = formatDateForFileName(new Date());
  const previewFileName = generateSnapshotFileName(new Date(), false, selectedBackupScope);
  const lastAutoDate = getLastAutoSnapshotDate();
  const hasSnapshotToday = lastAutoDate === todayStr || storedSnapshots.some((s) => s.snapshotDate === todayStr);

  if (!isOpen) return null;

  const getLocalCountForScope = (scope: 'all' | BackupSectionKey): string => {
    switch (scope) {
      case 'register':
        return `${localAssetsCount} assets`;
      case 'compliance_risk':
        return `${localPpmCount} scheduled`;
      case 'contractors':
        return `${localContractorsCount} contractors`;
      case 'callouts':
        return `${callouts.length} callouts`;
      case 'my_jobs':
        return `${myOwnedJobsCount} private jobs`;
      case 'changelog':
        return `${changeLogs.length} events`;
      case 'users':
        return `${teamMembers.length} users`;
      default:
        return isAdmin ? 'All 7 sections' : '6 permitted sections';
    }
  };

  const getCloudDestinationHint = (scope: 'all' | BackupSectionKey): string => {
    if (scope === 'my_jobs') return '/personal_job_snapshots (private to your account)';
    if (scope === 'users') return '/admin_snapshots (Administrators only)';
    if (scope === 'all') return 'Shared /snapshots + isolated private & admin collections';
    return '/snapshots (shared Estates CAFM repository)';
  };

  const openRestoreConfirm = (snapshot: DatabaseSnapshot) => {
    const available = getAvailableSectionsInSnapshot(snapshot, {
      isAdmin,
      ownerUid,
      allowImportedPrivate: true,
    });
    if (available.length === 0) {
      setActionNotice({
        type: 'error',
        message:
          snapshot.backupType === 'users' && !isAdmin
            ? 'Only an Estates Administrator can restore a Users roster backup.'
            : 'This backup does not contain any sections permitted for your account.',
      });
      return;
    }
    setRestoreConfirmSnapshot(snapshot);
    setRestoreSelectedSections(available);
  };

  const toggleRestoreSection = (section: BackupSectionKey) => {
    setRestoreSelectedSections((prev) =>
      prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section]
    );
  };

  const handleConfirmRestore = () => {
    if (!restoreConfirmSnapshot || restoreSelectedSections.length === 0) return;
    try {
      onRestoreSnapshot(restoreConfirmSnapshot, restoreSelectedSections);
      const sectionNames = restoreSelectedSections.map((s) => BACKUP_SECTION_MAP[s].label).join(', ');
      setActionNotice({
        type: 'success',
        message: `Restored ${sectionNames} from "${restoreConfirmSnapshot.fileName}".`,
      });
      setRestoreConfirmSnapshot(null);
      setRestoreSelectedSections([]);
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Restore failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const handleTriggerSnapshot = async (target: SnapshotTarget) => {
    if (selectedBackupScope === 'users' && !isAdmin) {
      setActionNotice({
        type: 'error',
        message: 'Only an Estates Administrator can create a Users roster backup.',
      });
      return;
    }
    if (selectedBackupScope === 'my_jobs' && !ownerUid) {
      setActionNotice({
        type: 'error',
        message: 'Sign in to back up your private My Jobs board.',
      });
      return;
    }

    setIsCreatingSnapshot(true);
    setSnapshotTargetActive(target);
    setActionNotice(null);
    try {
      const snapshot = await triggerDatabaseSnapshot({
        assets,
        contractors,
        callouts,
        personalJobs,
        changeLogs,
        teamMembers: isAdmin ? teamMembers : [],
        target,
        backupType: selectedBackupScope,
        userEmail: user?.email,
        ownerUid,
        ownerName: ownerDisplayName,
        isAdmin,
        includeTimeInFileName: storedSnapshots.some((s) => s.fileName === previewFileName),
        onSaveToCloud: user ? saveSnapshotToCloud : undefined,
      });

      await refreshSnapshots();

      const targetLabel =
        target === 'cloud_json'
          ? 'downloaded as JSON'
          : target === 'browser_storage'
          ? 'saved to browser storage'
          : target === 'both'
          ? 'saved locally, uploaded to cloud, and downloaded'
          : 'uploaded to Firebase Cloud DB';

      setActionNotice({
        type: 'success',
        message: `Backup created: "${snapshot.fileName}" (${getBackupScopeLabel(selectedBackupScope)}) — ${targetLabel}.`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Backup failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsCreatingSnapshot(false);
      setSnapshotTargetActive(null);
    }
  };

  const handleDeleteSnapshot = async (snapshot: DatabaseSnapshot) => {
    await deleteSnapshotFromBrowserStorage(snapshot.id);
    if (user) {
      try {
        await deleteSnapshotFromCloud(snapshot);
      } catch (err) {
        console.warn('Failed to delete snapshot from cloud DB:', err);
      }
    }
    await refreshSnapshots();
    setActionNotice({
      type: 'info',
      message: `Backup "${snapshot.fileName}" deleted.`,
    });
  };

  const handleClearLocalSnapshots = async () => {
    await clearAllStoredSnapshots();
    setConfirmClearLocal(false);
    await refreshSnapshots();
    setActionNotice({
      type: 'info',
      message: 'Local browser backup cache cleared. Cloud backups remain intact.',
    });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setActionNotice(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        const validation = validateSnapshotData(parsed);

        if (!validation.valid || !validation.snapshot) {
          throw new Error(validation.error || 'Invalid Estates CAFM backup JSON format.');
        }

        openRestoreConfirm(validation.snapshot);
      } catch (err) {
        setActionNotice({
          type: 'error',
          message: `Could not import backup: ${err instanceof Error ? err.message : String(err)}`,
        });
      } finally {
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setIsImporting(false);
      setActionNotice({
        type: 'error',
        message: 'Could not read the selected backup file.',
      });
    };
    reader.readAsText(file);
  };

  const handleToggleAutoSnapshot = (checked: boolean) => {
    setAutoSnapshotSetting(checked);
    setAutoSnapshotEnabled(checked);
    setActionNotice({
      type: 'info',
      message: checked
        ? 'Daily automatic local backup enabled.'
        : 'Daily automatic local backup disabled.',
    });
  };

  const handleToggleAutoPurge = async (checked: boolean) => {
    setAutoPurgeSetting(checked);
    setAutoPurgeEnabled(checked);
    if (checked) {
      const purgedCount = await purgeOldSnapshots(AUTO_PURGE_RETENTION_LIMIT * 4);
      await refreshSnapshots();
      setActionNotice({
        type: 'info',
        message:
          purgedCount > 0
            ? `Auto-purge enabled: pruned ${purgedCount} oldest local backup${purgedCount === 1 ? '' : 's'}.`
            : 'Auto-purge enabled to keep local browser storage tidy.',
      });
    } else {
      setActionNotice({
        type: 'info',
        message: 'Auto-purge disabled.',
      });
    }
  };

  const handleExecutePurge = async () => {
    if (purgeConfirmInput.trim() !== 'PURGE') return;
    setIsPurging(true);
    setActionNotice(null);
    try {
      if (onPurgeAll) {
        const result = await onPurgeAll();
        await refreshSnapshots();
        setStoredSnapshots([]);
        setActionNotice({
          type: 'success',
          message: result.onlinePurged
            ? `System purge completed: ${result.countSummary}`
            : 'System purge completed: local data and backups cleared.',
        });
      } else {
        await clearAllStoredSnapshots();
        await refreshSnapshots();
        setStoredSnapshots([]);
        setActionNotice({
          type: 'success',
          message: 'Local backups and cached records cleared.',
        });
      }
      setIsPurgeModalOpen(false);
      setPurgeConfirmInput('');
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Purge failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPurging(false);
    }
  };

  const runLiveSync = async (key: string, fn: () => Promise<void>, successMessage: string) => {
    setSyncingAction(key);
    setActionNotice(null);
    try {
      await fn();
      setActionNotice({ type: 'success', message: successMessage });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSyncingAction(null);
    }
  };

  const liveSyncRows: Array<{
    key: BackupSectionKey;
    label: string;
    collection: string;
    localCount: number;
    cloudCount: number;
    unit: string;
    privatePerUser?: boolean;
    adminOnly?: boolean;
    disabled?: boolean;
    onPush: () => Promise<void>;
    onPull: () => Promise<void>;
  }> = [
    {
      key: 'register',
      label: 'Register',
      collection: '/assets',
      localCount: localAssetsCount,
      cloudCount: cloudAssetsCount,
      unit: 'assets',
      onPush: onPushAssetsToCloud,
      onPull: onPullAssetsFromCloud,
    },
    {
      key: 'compliance_risk',
      label: 'Compliance & Risk Intelligence',
      collection: '/ppm_schedules',
      localCount: localPpmCount,
      cloudCount: cloudPpmCount,
      unit: 'scheduled',
      onPush: onPushPpmToCloud,
      onPull: onPullPpmFromCloud,
    },
    {
      key: 'contractors',
      label: 'Contractors',
      collection: '/contractors',
      localCount: localContractorsCount,
      cloudCount: cloudContractorsCount,
      unit: 'contractors',
      onPush: onPushContractorsToCloud,
      onPull: onPullContractorsFromCloud,
    },
    {
      key: 'callouts',
      label: 'Callouts',
      collection: '/callouts',
      localCount: callouts.length,
      cloudCount: cloudCalloutsCount,
      unit: 'callouts',
      onPush: onPushCalloutsToCloud,
      onPull: onPullCalloutsFromCloud,
    },
    {
      key: 'my_jobs',
      label: 'My Jobs',
      collection: '/personal_jobs',
      localCount: myOwnedJobsCount,
      cloudCount: cloudPersonalJobsCount,
      unit: 'jobs',
      privatePerUser: true,
      disabled: !user,
      onPush: onPushPersonalJobsToCloud,
      onPull: onPullPersonalJobsFromCloud,
    },
    {
      key: 'changelog',
      label: 'Change Log',
      collection: '/changelog',
      localCount: changeLogs.length,
      cloudCount: cloudChangeLogsCount,
      unit: 'events',
      onPush: async () => {
        if (onPushChangeLogsToCloud) await onPushChangeLogsToCloud();
      },
      onPull: async () => {
        if (onPullChangeLogsFromCloud) await onPullChangeLogsFromCloud();
      },
    },
    {
      key: 'users',
      label: 'Users',
      collection: '/team_members',
      localCount: teamMembers.length,
      cloudCount: cloudUsersCount,
      unit: 'users',
      adminOnly: true,
      disabled: !isAdmin,
      onPush: onPushUsersToCloud,
      onPull: onPullUsersFromCloud,
    },
  ];

  const restoreAvailableSections = restoreConfirmSnapshot
    ? getAvailableSectionsInSnapshot(restoreConfirmSnapshot, {
        isAdmin,
        ownerUid,
        allowImportedPrivate: true,
      })
    : [];
  const restoreHasLockedUsers = Boolean(
    restoreConfirmSnapshot &&
      !isAdmin &&
      restoreConfirmSnapshot.teamMembers &&
      restoreConfirmSnapshot.teamMembers.length > 0
  );

  return (
    <SlideOverDrawer
      panelId="cloud-sync-modal"
      size="4xl"
      closeOnEscape={!isPurgeModalOpen && !restoreConfirmSnapshot}
      ariaLabelledBy="cloud-sync-modal-title"
      panelClassName="text-slate-900 dark:text-slate-100"
      onClose={onClose}
    >
        {/* Unified Dark Drawer Header */}
        <header className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-slate-900 dark:bg-slate-950 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-600/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-slate-400">
                <span className="text-amber-300 font-semibold">CLOUD SYNC &amp; SNAPSHOTS</span>
                <span className="text-slate-600">·</span>
                <span>7 SECTIONS</span>
              </div>
              <h2 id="cloud-sync-modal-title" className="text-base font-bold tracking-tight text-white leading-snug">
                Cloud Backups &amp; Data Sync
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-open-purge-modal"
              type="button"
              onClick={() => {
                setPurgeConfirmInput('');
                setIsPurgeModalOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-rose-500/40 bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Permanently purge all cloud and local data"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Purge</span>
            </button>
            <button
              id="btn-close-cloud-sync-modal"
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close modal"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Tab Bar */}
        <div className="px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0 bg-slate-50/60 dark:bg-slate-900/80">
          <div className="flex items-center gap-1">
            <button
              id="tab-snapshots"
              type="button"
              onClick={() => setActiveTab('snapshots')}
              className={`py-2.5 px-3 text-xs font-medium transition flex items-center gap-2 cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
                activeTab === 'snapshots'
                  ? 'border-blue-700 dark:border-blue-400 text-blue-800 dark:text-blue-300'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Database Backups</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                ({storedSnapshots.length})
              </span>
            </button>
            <button
              id="tab-cloud-sync"
              type="button"
              onClick={() => setActiveTab('cloud_sync')}
              className={`py-2.5 px-3 text-xs font-medium transition flex items-center gap-2 cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
                activeTab === 'cloud_sync'
                  ? 'border-blue-700 dark:border-blue-400 text-blue-800 dark:text-blue-300'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Cloud className="w-4 h-4" />
              <span>Live Cloud Sync</span>
              {user && cloudSyncStatus === 'connected' && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" title="Connected to Firestore" />
              )}
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>{todayStr}</span>
            <span>·</span>
            <span>{hasSnapshotToday ? 'Backed up today' : 'No backup today'}</span>
          </div>
        </div>

        {/* Inline Status Notice */}
        {(actionNotice || errorMessage) && (
          <div
            id="snapshot-action-notice"
            className={`mx-5 mt-3 px-3.5 py-2.5 rounded-lg text-xs flex items-start justify-between gap-3 border shrink-0 ${
              actionNotice?.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                : actionNotice?.type === 'error' || (!actionNotice && errorMessage)
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
                : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60 text-blue-900 dark:text-blue-200'
            }`}
          >
            <div className="flex items-start gap-2">
              {actionNotice?.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              ) : actionNotice?.type === 'error' || (!actionNotice && errorMessage) ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
              )}
              <span>{actionNotice?.message || errorMessage}</span>
            </div>
            {actionNotice && (
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="text-current opacity-60 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* TAB 1: DATABASE BACKUPS & SNAPSHOTS */}
        {activeTab === 'snapshots' && (
          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {/* Step 1: Backup Scope Picker */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Create a Backup
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose an individual section or back up all sections at once.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                  {previewFileName}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {/* Individual 7 sections */}
                {BACKUP_SECTIONS.map((sec) => {
                  const Icon = getSectionIcon(sec.key);
                  const isLockedAdmin = Boolean(sec.adminOnly && !isAdmin);
                  const isSelected = selectedBackupScope === sec.key;

                  return (
                    <button
                      key={sec.key}
                      id={`btn-scope-${sec.key}`}
                      type="button"
                      disabled={isLockedAdmin}
                      onClick={() => setSelectedBackupScope(sec.key)}
                      className={`p-3 rounded-lg border text-left transition flex flex-col justify-between gap-2 ${
                        isLockedAdmin
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 opacity-55 cursor-not-allowed'
                          : isSelected
                          ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-600/20 cursor-pointer'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`p-1.5 rounded-md ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        {sec.privatePerUser && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <Lock className="w-3 h-3" /> Private
                          </span>
                        )}
                        {sec.adminOnly && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                            <Lock className="w-3 h-3" /> Admin
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                          {sec.label}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                          {isLockedAdmin ? 'Administrators only' : getLocalCountForScope(sec.key)}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {/* All Sections tile */}
                <button
                  id="btn-scope-all"
                  type="button"
                  onClick={() => setSelectedBackupScope('all')}
                  className={`p-3 rounded-lg border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                    selectedBackupScope === 'all'
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-600/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`p-1.5 rounded-md ${
                        selectedBackupScope === 'all'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Layers className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Complete
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                      All Sections
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                      {getLocalCountForScope('all')}
                    </p>
                  </div>
                </button>
              </div>

              {/* Save Action Row */}
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                  <p className="font-medium text-slate-900 dark:text-white">
                    Scope: {getBackupScopeLabel(selectedBackupScope)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cloud target: <span className="font-mono">{getCloudDestinationHint(selectedBackupScope)}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {user && (
                    <button
                      id="btn-snapshot-firestore"
                      type="button"
                      onClick={() => handleTriggerSnapshot('firestore_cloud')}
                      disabled={isCreatingSnapshot}
                      className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>
                        {isCreatingSnapshot && snapshotTargetActive === 'firestore_cloud'
                          ? 'Uploading...'
                          : 'Save to Cloud DB'}
                      </span>
                    </button>
                  )}

                  <button
                    id="btn-snapshot-cloud-json"
                    type="button"
                    onClick={() => handleTriggerSnapshot('cloud_json')}
                    disabled={isCreatingSnapshot}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>Download JSON</span>
                  </button>

                  <button
                    id="btn-snapshot-browser-storage"
                    type="button"
                    onClick={() => handleTriggerSnapshot('browser_storage')}
                    disabled={isCreatingSnapshot}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Save Locally</span>
                  </button>

                  <button
                    id="btn-snapshot-both"
                    type="button"
                    onClick={() => handleTriggerSnapshot('both')}
                    disabled={isCreatingSnapshot}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Save All Targets</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Step 2: Saved Backups Repository */}
            <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Saved Backups Repository
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Restore any individual backup, cherry-pick sections from an All backup, or restore all latest backups together.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {combinedLatestResult.snapshot && (
                    <button
                      id="btn-restore-all-latest"
                      type="button"
                      onClick={() => openRestoreConfirm(combinedLatestResult.snapshot!)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      title="Combine the latest available backup for each section and restore all or selected sections"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        Restore All Latest ({combinedLatestResult.snapshot.includedSections?.length || 0})
                      </span>
                    </button>
                  )}

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileImport}
                    accept=".json,application/json"
                    className="hidden"
                    id="snapshot-file-import-input"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isImporting}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isImporting ? 'Reading...' : 'Import JSON'}</span>
                  </button>

                  {storedSnapshots.length > 0 && !confirmClearLocal && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearLocal(true)}
                      className="px-2.5 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Clear Local
                    </button>
                  )}
                  {confirmClearLocal && (
                    <div className="flex items-center gap-1.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-2.5 py-1 rounded-lg">
                      <span className="text-[11px] text-red-800 dark:text-red-200">Clear browser cache?</span>
                      <button
                        type="button"
                        onClick={handleClearLocalSnapshots}
                        className="text-[11px] font-semibold text-red-700 dark:text-red-300 underline cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearLocal(false)}
                        className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer ml-1"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { key: 'everything', label: 'All Backups' },
                    { key: 'all', label: 'All Sections' },
                    ...BACKUP_SECTIONS.filter((s) => !s.adminOnly || isAdmin).map((s) => ({
                      key: s.key as HistoryFilterOption,
                      label: s.shortLabel,
                    })),
                  ] as Array<{ key: HistoryFilterOption; label: string }>
                ).map((item) => {
                  const count =
                    item.key === 'everything'
                      ? storedSnapshots.length
                      : storedSnapshots.filter((s) => normalizeBackupScope(s) === item.key).length;
                  const active = historyFilter === item.key;

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setHistoryFilter(item.key)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 border ${
                        active
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {item.label}{' '}
                      <span className="font-mono tabular-nums opacity-75">({count})</span>
                    </button>
                  );
                })}
              </div>

              {/* Repository List */}
              {isLoadingSnapshots ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-lg">
                  <RefreshCw className="w-4 h-4 animate-spin inline mr-2" />
                  Loading cloud and local backups...
                </div>
              ) : filteredSnapshots.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-lg space-y-1">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    No backups found for this filter.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Select a section above and save a backup, or import an existing JSON snapshot.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
                  {filteredSnapshots.map((snap) => {
                    const scope = normalizeBackupScope(snap);
                    const ScopeIcon = getSectionIcon(scope);
                    const isPrivate = scope === 'my_jobs';
                    const isUsersScope = scope === 'users';
                    const isCloud = snap.target === 'firestore_cloud' || snap.target === 'both';

                    return (
                      <div
                        key={snap.id}
                        className="px-3.5 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                            <ScopeIcon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {getBackupScopeLabel(scope)}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono text-xs text-slate-600 dark:text-slate-300 truncate max-w-[260px] sm:max-w-xs" title={snap.fileName}>
                                {snap.fileName}
                              </span>
                              {isPrivate && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  <Lock className="w-3 h-3" /> Private
                                </span>
                              )}
                              {isUsersScope && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400">
                                  <Lock className="w-3 h-3" /> Admin
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 font-mono tabular-nums">
                              <span>{formatDateTime(snap.createdAt)}</span>
                              <span>·</span>
                              <span className="font-sans">{getSnapshotSummaryText(snap, isAdmin)}</span>
                              <span>·</span>
                              <span className="font-sans">{isCloud ? 'Cloud DB' : 'Browser Local'}</span>
                              {snap.fileSizeBytes ? (
                                <>
                                  <span>·</span>
                                  <span>{formatBytes(snap.fileSizeBytes)}</span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => downloadSnapshotJsonFile(snap)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Download JSON file"
                          >
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            <span>JSON</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openRestoreConfirm(snap)}
                            className="px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Restore this backup"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSnapshot(snap)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                            title="Delete backup"
                            aria-label={`Delete ${snap.fileName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Automation Settings Footer */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSnapshotSetting}
                    onChange={(e) => handleToggleAutoSnapshot(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Automatic daily browser backup on first open</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPurgeSetting}
                    onChange={(e) => handleToggleAutoPurge(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Auto-prune older local backups</span>
                </label>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: LIVE CLOUD SYNCHRONIZATION */}
        {activeTab === 'cloud_sync' && (
          <div className="p-5 overflow-y-auto space-y-4 flex-1">
            {/* Connection & Account Bar */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      cloudSyncStatus === 'connected'
                        ? 'bg-emerald-500'
                        : cloudSyncStatus === 'syncing'
                        ? 'bg-blue-500'
                        : cloudSyncStatus === 'error' || cloudSyncStatus === 'quota_exceeded'
                        ? 'bg-red-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {user ? ownerDisplayName : 'Not signed in'}
                  </span>
                  {user && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      · {getUserRoleLabel(user)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {lastCloudSyncTime
                    ? `Last synced ${formatDateTime(lastCloudSyncTime.toISOString())}`
                    : 'Not synced in this session'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In to Sync</span>
                  </button>
                )}
              </div>
            </div>

            {/* 7-Section Individual Sync Table */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-12 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="col-span-5">Section</span>
                <span className="col-span-2 text-right">Local</span>
                <span className="col-span-2 text-right">Cloud</span>
                <span className="col-span-3 text-right">Actions</span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {liveSyncRows.map((row) => {
                  const Icon = getSectionIcon(row.key);
                  const pushKey = `push-${row.key}`;
                  const pullKey = `pull-${row.key}`;

                  return (
                    <div
                      key={row.key}
                      className={`px-4 py-3 grid grid-cols-1 sm:grid-cols-12 items-center gap-2.5 bg-white dark:bg-slate-900 ${
                        row.disabled ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="sm:col-span-5 flex items-center gap-2.5 min-w-0">
                        <span className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">
                              {row.label}
                            </span>
                            {row.privatePerUser && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <Lock className="w-3 h-3" /> Private
                              </span>
                            )}
                            {row.adminOnly && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                                <Lock className="w-3 h-3" /> Admin
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {row.collection}
                          </span>
                        </div>
                      </div>

                      <div className="sm:col-span-2 flex sm:justify-end items-center justify-between text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="sm:hidden font-sans text-slate-500">Local:</span>
                        <span>
                          {row.localCount} <span className="font-sans text-[11px] text-slate-400">{row.unit}</span>
                        </span>
                      </div>

                      <div className="sm:col-span-2 flex sm:justify-end items-center justify-between text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="sm:hidden font-sans text-slate-500">Cloud:</span>
                        <span>
                          {row.cloudCount} <span className="font-sans text-[11px] text-slate-400">{row.unit}</span>
                        </span>
                      </div>

                      <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(row.disabled || syncingAction)}
                          onClick={() =>
                            runLiveSync(
                              pushKey,
                              row.onPush,
                              `Pushed ${row.label} (${row.localCount} ${row.unit}) to Firebase Cloud DB.`
                            )
                          }
                          className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                          title={`Push ${row.label} to Cloud DB`}
                        >
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>{syncingAction === pushKey ? 'Pushing...' : 'Push'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(row.disabled || !user || syncingAction)}
                          onClick={() =>
                            runLiveSync(
                              pullKey,
                              row.onPull,
                              `Pulled latest ${row.label} from Firebase Cloud DB.`
                            )
                          }
                          className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                          title={`Pull ${row.label} from Cloud DB`}
                        >
                          <DownloadCloud className="w-3.5 h-3.5" />
                          <span>{syncingAction === pullKey ? 'Pulling...' : 'Pull'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Full Sync Controls */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Full Database Synchronization
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sync all {isAdmin ? '7' : '6 permitted'} sections in one step. My Jobs syncs privately to your account.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(syncingAction)}
                  onClick={() =>
                    runLiveSync(
                      'push-all',
                      onPushToCloud,
                      'Pushed all permitted sections to Firebase Cloud DB.'
                    )
                  }
                  className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>{syncingAction === 'push-all' ? 'Pushing All...' : 'Push All to Cloud'}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(!user || syncingAction)}
                  onClick={() =>
                    runLiveSync(
                      'pull-all',
                      onPullFromCloud,
                      'Pulled all permitted sections from Firebase Cloud DB.'
                    )
                  }
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <DownloadCloud className="w-4 h-4" />
                  <span>{syncingAction === 'pull-all' ? 'Pulling All...' : 'Pull All from Cloud'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Selective Restore Confirmation Sub-Drawer */}
        <SlideOverDrawer
          isOpen={Boolean(restoreConfirmSnapshot)}
          onClose={() => setRestoreConfirmSnapshot(null)}
          size="lg"
          zIndexClass="z-[60]"
          ariaLabel="Confirm Backup Restore"
        >
          {restoreConfirmSnapshot && (
            <>
              <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-slate-400 truncate max-w-xs">
                      {restoreConfirmSnapshot.fileName}
                    </p>
                    <h4 className="text-base font-bold text-white tracking-tight leading-snug">
                      Confirm Backup Restore
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRestoreConfirmSnapshot(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {restoreAvailableSections.length === 1 ? (
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Single-section restore: {BACKUP_SECTION_MAP[restoreAvailableSections[0]].label}
                    </p>
                    <p>
                      Only <strong className="font-semibold">{BACKUP_SECTION_MAP[restoreAvailableSections[0]].label}</strong>{' '}
                      ({getSnapshotSectionRecordCount(restoreConfirmSnapshot, restoreAvailableSections[0])} records) will be restored. All other sections remain untouched.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Select sections to restore ({restoreSelectedSections.length}/{restoreAvailableSections.length})
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setRestoreSelectedSections(restoreAvailableSections)}
                          className="text-blue-700 dark:text-blue-400 hover:underline font-medium cursor-pointer"
                        >
                          Select All
                        </button>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <button
                          type="button"
                          onClick={() => setRestoreSelectedSections([])}
                          className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
                      {restoreAvailableSections.map((secKey) => {
                        const meta = BACKUP_SECTION_MAP[secKey];
                        const checked = restoreSelectedSections.includes(secKey);
                        const count = getSnapshotSectionRecordCount(restoreConfirmSnapshot, secKey);

                        return (
                          <label
                            key={secKey}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRestoreSection(secKey)}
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
                              </div>
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                              {count} records
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {restoreSelectedSections.includes('my_jobs') && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      My Jobs is strictly private to your account and will not be logged in the shared Change Log.
                    </span>
                  </p>
                )}

                {restoreHasLockedUsers && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Users roster records in this file are restricted to Estates Administrators and will be skipped.
                    </span>
                  </p>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setRestoreConfirmSnapshot(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-confirm-selective-restore"
                  type="button"
                  disabled={restoreSelectedSections.length === 0}
                  onClick={handleConfirmRestore}
                  className="px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {restoreSelectedSections.length === restoreAvailableSections.length &&
                    restoreAvailableSections.length > 1
                      ? `Restore All (${restoreSelectedSections.length})`
                      : `Restore Selected (${restoreSelectedSections.length})`}
                  </span>
                </button>
              </div>
            </>
          )}
        </SlideOverDrawer>

        {/* Complete System Purge Confirmation Sub-Drawer */}
        <SlideOverDrawer
          isOpen={isPurgeModalOpen}
          onClose={() => {
            if (!isPurging) setIsPurgeModalOpen(false);
          }}
          closeOnBackdropClick={!isPurging}
          closeOnEscape={!isPurging}
          size="md"
          zIndexClass="z-[60]"
          ariaLabel="Confirm Complete System Purge"
        >
          <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
                <AlertOctagon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-mono font-semibold text-rose-400">
                  PERMANENT WIPE
                </div>
                <h4 className="text-base font-bold text-white tracking-tight leading-snug">
                  Confirm Complete System Purge
                </h4>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsPurgeModalOpen(false)}
              disabled={isPurging}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Type <strong className="font-mono text-red-700 dark:text-red-400">PURGE</strong> below to confirm permanently wiping Estates CAFM data.
            </p>
            <input
              type="text"
              value={purgeConfirmInput}
              onChange={(e) => setPurgeConfirmInput(e.target.value)}
              placeholder="Type PURGE"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-red-600"
            />
          </div>
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsPurgeModalOpen(false)}
              disabled={isPurging}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={purgeConfirmInput.trim() !== 'PURGE' || isPurging}
              onClick={handleExecutePurge}
              className="px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {isPurging ? 'Purging...' : 'Confirm Purge'}
            </button>
          </div>
        </SlideOverDrawer>
    </SlideOverDrawer>
  );
};
