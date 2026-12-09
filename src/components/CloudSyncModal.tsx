import React, { useState, useEffect, useRef } from 'react';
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
  Radio,
  Calendar,
  FileJson,
  HardDrive,
  Trash2,
  RotateCcw,
  Upload,
  ArrowDownToLine,
  Check,
  Clock,
  Layers,
  AlertTriangle,
  Users,
  CalendarRange,
  Building2,
  Filter,
  AlertOctagon,
  ExternalLink,
  History,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { getUserDisplayName, getUserRoleLabel } from '../utils/userAuth';
import { AssetItem, BackupType, ContractorSupplier, DatabaseSnapshot, SessionChangeLogEntry, SnapshotTarget } from '../types';
import {
  formatDateForFileName,
  generateSnapshotFileName,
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
  cloudSyncStatus: 'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded';
  cloudAssetsCount: number;
  localAssetsCount: number;
  cloudContractorsCount: number;
  localContractorsCount: number;
  cloudPpmCount: number;
  localPpmCount: number;
  cloudChangeLogsCount?: number;
  lastCloudSyncTime: Date | null;
  errorMessage?: string | null;
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  changeLogs: SessionChangeLogEntry[];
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
  onPushChangeLogsToCloud?: () => Promise<void>;
  onPullChangeLogsFromCloud?: () => Promise<void>;
  onRestoreSnapshot: (snapshot: DatabaseSnapshot) => void;
  onPurgeAll?: () => Promise<{ onlinePurged: boolean; countSummary: string }>;
}

const getSnapshotScope = (snap: DatabaseSnapshot): BackupType => {
  if (snap.backupType) return snap.backupType;
  if (snap.changeLogCount && !snap.assetsCount && !snap.ppmScheduleCount && !snap.contractorsCount) {
    return 'changelog';
  }
  if (snap.ppmScheduleCount && !snap.assetsCount) {
    return 'ppm_schedule';
  }
  return 'all';
};

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  user,
  cloudSyncStatus,
  cloudAssetsCount,
  localAssetsCount,
  cloudContractorsCount,
  localContractorsCount,
  cloudPpmCount,
  localPpmCount,
  cloudChangeLogsCount = 0,
  lastCloudSyncTime,
  errorMessage,
  assets,
  contractors,
  changeLogs,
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
  onPushChangeLogsToCloud,
  onPullChangeLogsFromCloud,
  onRestoreSnapshot,
  onPurgeAll,
}) => {
  const [activeTab, setActiveTab] = useState<'snapshots' | 'cloud_sync'>('snapshots');
  const [selectedBackupScope, setSelectedBackupScope] = useState<BackupType>('ppm_schedule');
  const [historyFilterScope, setHistoryFilterScope] = useState<'all' | BackupType>('all');

  // Push / Pull loading states
  const [isPushingAll, setIsPushingAll] = useState(false);
  const [isPullingAll, setIsPullingAll] = useState(false);
  const [isPushingPpm, setIsPushingPpm] = useState(false);
  const [isPullingPpm, setIsPullingPpm] = useState(false);
  const [isPushingAssets, setIsPushingAssets] = useState(false);
  const [isPullingAssets, setIsPullingAssets] = useState(false);
  const [isPushingContractors, setIsPushingContractors] = useState(false);
  const [isPullingContractors, setIsPullingContractors] = useState(false);
  const [isPushingChangeLogs, setIsPushingChangeLogs] = useState(false);
  const [isPullingChangeLogs, setIsPullingChangeLogs] = useState(false);

  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Snapshot manager states
  const [storedSnapshots, setStoredSnapshots] = useState<DatabaseSnapshot[]>([]);
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [snapshotTargetActive, setSnapshotTargetActive] = useState<SnapshotTarget | null>(null);
  const [autoSnapshotSetting, setAutoSnapshotSetting] = useState<boolean>(() => isAutoSnapshotEnabled());
  const [autoPurgeSetting, setAutoPurgeSetting] = useState<boolean>(() => isAutoPurgeEnabled());
  const [restoreConfirmSnapshot, setRestoreConfirmSnapshot] = useState<DatabaseSnapshot | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // System Purge states
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false);
  const [purgeConfirmInput, setPurgeConfirmInput] = useState('');
  const [isPurging, setIsPurging] = useState(false);

  const todayStr = formatDateForFileName(new Date());
  const previewFileName = generateSnapshotFileName(new Date(), false, selectedBackupScope);
  const lastAutoDate = getLastAutoSnapshotDate();
  const hasSnapshotToday = lastAutoDate === todayStr || storedSnapshots.some((s) => s.snapshotDate === todayStr);

  // Load stored snapshots on mount or when modal opens
  useEffect(() => {
    if (isOpen) {
      refreshSnapshots();
      setAutoSnapshotSetting(isAutoSnapshotEnabled());
      setAutoPurgeSetting(isAutoPurgeEnabled());
    }
  }, [isOpen]);

  const refreshSnapshots = async () => {
    const local = await getStoredSnapshots();
    if (user) {
      try {
        const cloudSnaps = await fetchSnapshotsFromCloud();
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
  };

  if (!isOpen) return null;

  // Filtered snapshot history list
  const filteredSnapshots = storedSnapshots.filter((s) => {
    if (historyFilterScope === 'all') return true;
    return getSnapshotScope(s) === historyFilterScope;
  });

  // Dedicated push and pull handlers
  const handlePushAll = async () => {
    setIsPushingAll(true);
    setActionNotice(null);
    try {
      await onPushToCloud();
      setActionNotice({
        type: 'success',
        message: 'Successfully uploaded all local assets, PPM schedules, and contractors to Firebase Cloud DB.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to upload to cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPushingAll(false);
    }
  };

  const handlePullAll = async () => {
    setIsPullingAll(true);
    setActionNotice(null);
    try {
      await onPullFromCloud();
      setActionNotice({
        type: 'success',
        message: 'Successfully pulled all assets, PPM schedules, and contractors from Firebase Cloud DB.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to pull from cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPullingAll(false);
    }
  };

  const handlePushPpm = async () => {
    setIsPushingPpm(true);
    setActionNotice(null);
    try {
      await onPushPpmToCloud();
      setActionNotice({
        type: 'success',
        message: `Successfully synchronized ${localPpmCount} PPM Schedule service dates to Cloud DB (/ppm_schedules).`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to sync PPM schedule to cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPushingPpm(false);
    }
  };

  const handlePullPpm = async () => {
    setIsPullingPpm(true);
    setActionNotice(null);
    try {
      await onPullPpmFromCloud();
      setActionNotice({
        type: 'success',
        message: 'Successfully pulled latest PPM schedules from Cloud DB and refreshed Next Service Dates.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to pull PPM schedule from cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPullingPpm(false);
    }
  };

  const handlePushAssets = async () => {
    setIsPushingAssets(true);
    setActionNotice(null);
    try {
      await onPushAssetsToCloud();
      setActionNotice({
        type: 'success',
        message: `Successfully synced ${localAssetsCount} Asset Register records to Cloud DB (/assets).`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to sync assets to cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPushingAssets(false);
    }
  };

  const handlePullAssets = async () => {
    setIsPullingAssets(true);
    setActionNotice(null);
    try {
      await onPullAssetsFromCloud();
      setActionNotice({
        type: 'success',
        message: 'Successfully pulled latest Asset Register records from Cloud DB.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to pull assets from cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPullingAssets(false);
    }
  };

  const handlePushContractors = async () => {
    setIsPushingContractors(true);
    setActionNotice(null);
    try {
      await onPushContractorsToCloud();
      setActionNotice({
        type: 'success',
        message: `Successfully synced ${localContractorsCount} Contractors to Cloud DB (/contractors).`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to sync contractors to cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPushingContractors(false);
    }
  };

  const handlePullContractors = async () => {
    setIsPullingContractors(true);
    setActionNotice(null);
    try {
      await onPullContractorsFromCloud();
      setActionNotice({
        type: 'success',
        message: 'Successfully pulled latest Contractors from Cloud DB.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to pull contractors from cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPullingContractors(false);
    }
  };

  const handlePushChangeLogs = async () => {
    if (!onPushChangeLogsToCloud) return;
    setIsPushingChangeLogs(true);
    setActionNotice(null);
    try {
      await onPushChangeLogsToCloud();
      setActionNotice({
        type: 'success',
        message: `Successfully synced ${changeLogs.length} Change Log audit events to Cloud DB (/changelog).`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to sync Change Log to cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPushingChangeLogs(false);
    }
  };

  const handlePullChangeLogs = async () => {
    if (!onPullChangeLogsFromCloud) return;
    setIsPullingChangeLogs(true);
    setActionNotice(null);
    try {
      await onPullChangeLogsFromCloud();
      setActionNotice({
        type: 'success',
        message: 'Successfully pulled latest all-user Change Log entries from Cloud DB.',
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Failed to pull Change Log from cloud: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPullingChangeLogs(false);
    }
  };

  // Trigger manual snapshot with selected scope and current date as file name
  const handleTriggerSnapshot = async (target: SnapshotTarget) => {
    setIsCreatingSnapshot(true);
    setSnapshotTargetActive(target);
    setActionNotice(null);
    try {
      const snapshot = await triggerDatabaseSnapshot({
        assets,
        contractors,
        changeLogs,
        target,
        backupType: selectedBackupScope,
        userEmail: user?.email,
        includeTimeInFileName: storedSnapshots.some((s) => s.fileName === previewFileName),
        onSaveToCloud: user ? saveSnapshotToCloud : undefined,
      });

      await refreshSnapshots();

      let targetLabel = '';
      if (target === 'cloud_json') targetLabel = 'downloaded as Cloud JSON file';
      else if (target === 'browser_storage') targetLabel = 'saved to Browser Storage';
      else if (target === 'both') targetLabel = 'saved to Browser Storage and downloaded as Cloud JSON file';
      else if (target === 'firestore_cloud') targetLabel = 'uploaded to Firestore Cloud collection';

      const scopeName =
        selectedBackupScope === 'ppm_schedule'
          ? `PPM Schedule (${snapshot.ppmScheduleCount || 0} scheduled assets)`
          : selectedBackupScope === 'assets'
          ? `Asset Register (${snapshot.assetsCount} assets)`
          : selectedBackupScope === 'contractors'
          ? `Contractors (${snapshot.contractorsCount} vendors)`
          : selectedBackupScope === 'changelog'
          ? `Change Log (${snapshot.changeLogCount || 0} audit events)`
          : `Full Database (${snapshot.assetsCount} assets, ${snapshot.contractorsCount} contractors)`;

      setActionNotice({
        type: 'success',
        message: `Backup created: "${snapshot.fileName}" [${scopeName}] ${targetLabel}.`,
      });
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Backup creation failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsCreatingSnapshot(false);
      setSnapshotTargetActive(null);
    }
  };

  const handleToggleAutoSnapshot = (checked: boolean) => {
    setAutoSnapshotSetting(checked);
    setAutoSnapshotEnabled(checked);
    setActionNotice({
      type: 'info',
      message: checked
        ? 'Automatic daily snapshot enabled. Backups will trigger with the current date filename on startup.'
        : 'Automatic daily snapshot disabled. Manual backups remain available.',
    });
  };

  const handleToggleAutoPurge = async (checked: boolean) => {
    setAutoPurgeSetting(checked);
    setAutoPurgeEnabled(checked);
    if (checked) {
      const purgedCount = await purgeOldSnapshots(AUTO_PURGE_RETENTION_LIMIT);
      await refreshSnapshots();
      setActionNotice({
        type: 'info',
        message:
          purgedCount > 0
            ? `Auto-Purge enabled: Retained the ${AUTO_PURGE_RETENTION_LIMIT} most recent daily backups (${purgedCount} older backup${purgedCount > 1 ? 's' : ''} purged).`
            : `Auto-Purge enabled: Configured to keep only the ${AUTO_PURGE_RETENTION_LIMIT} most recent daily backups to prevent browser storage overflow.`,
      });
    } else {
      setActionNotice({
        type: 'info',
        message: 'Auto-Purge disabled. Standard backup history will be retained.',
      });
    }
  };

  const handleDeleteSnapshot = async (snapshot: DatabaseSnapshot) => {
    await deleteSnapshotFromBrowserStorage(snapshot.id);
    if (user) {
      try {
        await deleteSnapshotFromCloud(snapshot.id);
      } catch (err) {
        console.warn('Failed to delete snapshot from cloud DB:', err);
      }
    }
    await refreshSnapshots();
    setActionNotice({
      type: 'info',
      message: `Backup "${snapshot.fileName}" removed from storage.`,
    });
  };

  const handleClearAllSnapshots = async () => {
    if (window.confirm('Are you sure you want to clear all stored backups from browser memory?')) {
      await clearAllStoredSnapshots();
      await refreshSnapshots();
      setActionNotice({
        type: 'info',
        message: 'All stored backups have been removed from browser storage.',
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
            ? `Complete System Purge Successful: All online cloud and local backups, assets, schedules, and contractors have been permanently cleared. ${result.countSummary}`
            : 'Complete System Purge Successful: All local backups, assets, schedules, and contractors have been permanently cleared.',
        });
      } else {
        await clearAllStoredSnapshots();
        await refreshSnapshots();
        setStoredSnapshots([]);
        setActionNotice({
          type: 'success',
          message: 'All local backups, assets, schedules, and contractors have been purged.',
        });
      }
      setIsPurgeModalOpen(false);
      setPurgeConfirmInput('');
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Purge operation failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsPurging(false);
    }
  };

  const handleConfirmRestore = () => {
    if (!restoreConfirmSnapshot) return;
    try {
      onRestoreSnapshot(restoreConfirmSnapshot);
      const scope = getSnapshotScope(restoreConfirmSnapshot);
      let msg = `Database successfully restored from backup "${restoreConfirmSnapshot.fileName}".`;
      if (scope === 'ppm_schedule') {
        msg = `PPM Schedule restored from backup "${restoreConfirmSnapshot.fileName}". Updated service dates and frequencies.`;
      } else if (scope === 'contractors') {
        msg = `Contractors directory restored from backup "${restoreConfirmSnapshot.fileName}".`;
      } else if (scope === 'changelog') {
        msg = `Estates CAFM Change Log restored from backup "${restoreConfirmSnapshot.fileName}".`;
      }

      setActionNotice({
        type: 'success',
        message: msg,
      });
      setRestoreConfirmSnapshot(null);
    } catch (err) {
      setActionNotice({
        type: 'error',
        message: `Restore failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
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
          throw new Error(validation.error || 'Invalid backup snapshot file format.');
        }

        setRestoreConfirmSnapshot(validation.snapshot);
      } catch (err) {
        setActionNotice({
          type: 'error',
          message: `Failed to parse backup file: ${err instanceof Error ? err.message : String(err)}`,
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

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        id="cloud-sync-modal"
        className="bg-white border-2 border-slate-300 rounded-xl shadow-2xl max-w-4xl w-full p-5 sm:p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-900 text-white shrink-0 shadow-xs">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                  Cloud Backups &amp; Data Sync
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-200">
                  Separated Backups
                </span>
                {user && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-200 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Live Firebase
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Independent cloud sync &amp; backups for PPM Schedule, Asset Register, Contractors, and Change Log
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              id="btn-open-purge-modal"
              type="button"
              onClick={() => {
                setPurgeConfirmInput('');
                setIsPurgeModalOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-300 text-red-700 hover:text-red-900 text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-2xs hover:border-red-500"
              title="Purge all online cloud and local backups, assets, schedules, and contractors"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-600" />
              <span>Purge</span>
            </button>
            <button
              id="btn-close-cloud-sync-modal"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 gap-2 shrink-0">
          <button
            id="tab-snapshots"
            type="button"
            onClick={() => setActiveTab('snapshots')}
            className={`pb-2.5 px-3 text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-2 cursor-pointer border-b-2 ${
              activeTab === 'snapshots'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Database Backups &amp; Snapshots ({storedSnapshots.length})</span>
          </button>
          <button
            id="tab-cloud-sync"
            type="button"
            onClick={() => setActiveTab('cloud_sync')}
            className={`pb-2.5 px-3 text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-2 cursor-pointer border-b-2 ${
              activeTab === 'cloud_sync'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Cloud className="w-4 h-4" />
            <span>Live Cloud Synchronization</span>
            {user && cloudSyncStatus === 'connected' && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
            )}
          </button>
        </div>

        {/* Notification Alert Banner */}
        {actionNotice && (
          <div
            id="snapshot-action-notice"
            className={`p-3 rounded-lg text-xs flex items-start gap-2 border shrink-0 ${
              actionNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : actionNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
            ) : actionNotice.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-700 mt-0.5" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 text-blue-700 mt-0.5" />
            )}
            <span className="font-medium">{actionNotice.message}</span>
          </div>
        )}

        {/* Tab 1: Database Snapshots & Backups */}
        {activeTab === 'snapshots' && (
          <div className="overflow-y-auto space-y-4 pr-1 flex-1">
            {/* Step 1: Select Backup Scope (Separate PPM vs Asset List vs Contractors) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-blue-900" />
                  Select Backup Scope (Kept Strictly Separate):
                </span>
                <span className="px-2 py-0.5 bg-blue-900 text-white rounded text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Today: {todayStr}
                </span>
              </div>

              {/* 5 Scope Selector Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {/* 1. PPM Schedule Backup */}
                <button
                  type="button"
                  onClick={() => setSelectedBackupScope('ppm_schedule')}
                  className={`p-3 rounded-lg border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                    selectedBackupScope === 'ppm_schedule'
                      ? 'border-purple-600 bg-purple-50/70 text-purple-950 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="p-1.5 rounded-md bg-purple-100 text-purple-800">
                      <CalendarRange className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-200/80 text-purple-900">
                      SEPARATE
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-black uppercase tracking-tight">PPM Schedule</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium leading-snug">
                      Next service dates, frequencies &amp; task assignments only
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-bold text-purple-800 font-mono">
                    {localPpmCount} scheduled items
                  </span>
                </button>

                {/* 2. Asset List Backup */}
                <button
                  type="button"
                  onClick={() => setSelectedBackupScope('assets')}
                  className={`p-3 rounded-lg border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                    selectedBackupScope === 'assets'
                      ? 'border-blue-600 bg-blue-50/70 text-blue-950 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="p-1.5 rounded-md bg-blue-100 text-blue-800">
                      <Building2 className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-200/80 text-blue-900">
                      SEPARATE
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-black uppercase tracking-tight">Asset Register</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium leading-snug">
                      CAFM equipment catalog, locations, BSRIA &amp; SFG20 codes
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-bold text-blue-800 font-mono">
                    {localAssetsCount} assets
                  </span>
                </button>

                {/* 3. Contractors Backup */}
                <button
                  type="button"
                  onClick={() => setSelectedBackupScope('contractors')}
                  className={`p-3 rounded-lg border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                    selectedBackupScope === 'contractors'
                      ? 'border-amber-600 bg-amber-50/70 text-amber-950 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="p-1.5 rounded-md bg-amber-100 text-amber-800">
                      <Users className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-900">
                      SEPARATE
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-black uppercase tracking-tight">Contractors</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium leading-snug">
                      Specialist trades, accounts, SLAs &amp; emergency hotlines
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-bold text-amber-800 font-mono">
                    {localContractorsCount} vendors
                  </span>
                </button>

                {/* 4. Estates CAFM Change Log Backup */}
                <button
                  id="btn-scope-changelog"
                  type="button"
                  onClick={() => setSelectedBackupScope('changelog')}
                  className={`p-3 rounded-lg border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                    selectedBackupScope === 'changelog'
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="p-1.5 rounded-md bg-indigo-100 text-indigo-800">
                      <History className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-200/80 text-indigo-900">
                      SEPARATE
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-black uppercase tracking-tight">Change Log</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium leading-snug">
                      All-user audit trail, timestamps &amp; modification history
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-bold text-indigo-800 font-mono">
                    {changeLogs.length} events
                  </span>
                </button>

                {/* 5. Complete System Backup */}
                <button
                  type="button"
                  onClick={() => setSelectedBackupScope('all')}
                  className={`p-3 rounded-lg border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                    selectedBackupScope === 'all'
                      ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="p-1.5 rounded-md bg-emerald-100 text-emerald-800">
                      <Layers className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-200/80 text-emerald-900">
                      FULL
                    </span>
                  </div>
                  <div className="mt-2">
                    <p className="text-xs font-black uppercase tracking-tight">Complete System</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium leading-snug">
                      All assets, PPM schedules, contractors &amp; change log
                    </p>
                  </div>
                  <span className="mt-2 text-[10px] font-bold text-emerald-800 font-mono">
                    All Entities
                  </span>
                </button>
              </div>

              {/* Dynamic Target File Name Preview */}
              <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700">Generated File Name:</span>
                  <code className="bg-white border border-slate-300 px-2 py-0.5 rounded text-xs font-mono font-black text-blue-950 shadow-2xs">
                    {previewFileName}
                  </code>
                </div>
                <span className="text-[11px] text-slate-500 font-medium">
                  {selectedBackupScope === 'ppm_schedule' && 'Only extracts PPM schedule data, preserving asset & contractor separation'}
                  {selectedBackupScope === 'assets' && 'Only extracts asset register data, excluding contractors'}
                  {selectedBackupScope === 'contractors' && 'Only extracts contractor vendor records'}
                  {selectedBackupScope === 'changelog' && 'Only extracts Estates CAFM Change Log audit events from all users'}
                  {selectedBackupScope === 'all' && 'Comprehensive full-database snapshot'}
                </span>
              </div>
            </div>

            {/* Trigger Actions for Selected Scope */}
            <div>
              <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2">
                Export / Save Selected Backup ({selectedBackupScope.replace('_', ' ').toUpperCase()})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* 1. Cloud JSON File */}
                <button
                  id="btn-snapshot-cloud-json"
                  type="button"
                  onClick={() => handleTriggerSnapshot('cloud_json')}
                  disabled={isCreatingSnapshot}
                  className="p-3 rounded-lg border-2 border-blue-900 bg-blue-950 text-white hover:bg-blue-900 transition flex flex-col items-start gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 text-left group"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="p-1.5 bg-blue-900 rounded-md text-white group-hover:scale-105 transition-transform">
                      <DownloadCloud className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-blue-800 text-blue-100 rounded">
                      .JSON
                    </span>
                  </div>
                  <span className="text-xs font-black uppercase tracking-wider mt-1">
                    Download Cloud JSON
                  </span>
                  <span className="text-[11px] text-blue-200">
                    Exports {previewFileName}
                  </span>
                </button>

                {/* 2. Browser Storage */}
                <button
                  id="btn-snapshot-browser-storage"
                  type="button"
                  onClick={() => handleTriggerSnapshot('browser_storage')}
                  disabled={isCreatingSnapshot}
                  className="p-3 rounded-lg border-2 border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition flex flex-col items-start gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 text-left group"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="p-1.5 bg-slate-100 border border-slate-200 rounded-md text-slate-700 group-hover:scale-105 transition-transform">
                      <HardDrive className="w-4 h-4 text-slate-700" />
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                      LOCAL
                    </span>
                  </div>
                  <span className="text-xs font-black uppercase tracking-wider mt-1 text-slate-900">
                    Browser Storage (IndexedDB)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Saves backup point into local browser memory
                  </span>
                </button>

                {/* 3. Dual Backup */}
                <button
                  id="btn-snapshot-both"
                  type="button"
                  onClick={() => handleTriggerSnapshot('both')}
                  disabled={isCreatingSnapshot}
                  className="p-3 rounded-lg border-2 border-emerald-700 bg-emerald-800 text-white hover:bg-emerald-700 transition flex flex-col items-start gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 text-left group"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="p-1.5 bg-emerald-700 rounded-md text-white group-hover:scale-105 transition-transform">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-emerald-900 text-emerald-100 rounded">
                      DUAL
                    </span>
                  </div>
                  <span className="text-xs font-black uppercase tracking-wider mt-1">
                    Dual Backup (Both)
                  </span>
                  <span className="text-[11px] text-emerald-100">
                    Saves locally AND downloads JSON file
                  </span>
                </button>
              </div>

              {/* Firestore Cloud Snapshot Option if signed in */}
              {user && (
                <div className="mt-2.5 flex items-center justify-between p-2.5 bg-purple-50/80 border border-purple-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-purple-900" />
                    <span className="text-xs font-bold text-purple-900">
                      Sync to Firebase Firestore /snapshots Collection:
                    </span>
                  </div>
                  <button
                    id="btn-snapshot-firestore"
                    type="button"
                    onClick={() => handleTriggerSnapshot('firestore_cloud')}
                    disabled={isCreatingSnapshot}
                    className="px-2.5 py-1 rounded bg-purple-900 hover:bg-purple-800 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload {selectedBackupScope.replace('_', ' ').toUpperCase()} Backup to Cloud DB</span>
                  </button>
                </div>
              )}
            </div>

            {/* Saved Backups Repository Table with Scope Filter */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Saved Backups Repository ({storedSnapshots.length})
                  </p>
                  {/* Scope filter pills */}
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setHistoryFilterScope('all')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        historyFilterScope === 'all' ? 'bg-white text-blue-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilterScope('ppm_schedule')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        historyFilterScope === 'ppm_schedule' ? 'bg-purple-600 text-white shadow-2xs' : 'text-slate-500 hover:text-purple-800'
                      }`}
                    >
                      PPM
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilterScope('assets')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        historyFilterScope === 'assets' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-500 hover:text-blue-800'
                      }`}
                    >
                      Assets
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilterScope('contractors')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        historyFilterScope === 'contractors' ? 'bg-amber-600 text-white shadow-2xs' : 'text-slate-500 hover:text-amber-800'
                      }`}
                    >
                      Contractors
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryFilterScope('changelog')}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        historyFilterScope === 'changelog' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-500 hover:text-indigo-800'
                      }`}
                    >
                      Change Log
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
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
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    title="Import backup from external JSON file"
                  >
                    <Upload className="w-3 h-3 text-slate-600" />
                    <span>{isImporting ? 'Reading...' : 'Import Backup JSON'}</span>
                  </button>
                  {storedSnapshots.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllSnapshots}
                      className="px-2 py-1 rounded text-slate-600 hover:bg-slate-100 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      title="Clear local backup history from browser"
                    >
                      <Trash2 className="w-3 h-3 text-slate-500" />
                      <span>Clear Backups</span>
                    </button>
                  )}
                  <button
                    id="btn-tab-purge-all"
                    type="button"
                    onClick={() => {
                      setPurgeConfirmInput('');
                      setIsPurgeModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1 cursor-pointer shadow-xs"
                    title="Purge all backups, assets, schedules, and contractors (online & local)"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Purge</span>
                  </button>
                </div>
              </div>

              {filteredSnapshots.length === 0 ? (
                <div className="text-center py-6 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50/50">
                  <Database className="w-8 h-8 mx-auto text-slate-300 mb-1" />
                  <p className="text-xs font-bold text-slate-700">No backups found for this scope</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Select a scope above and click "Download Cloud JSON" or "Browser Storage" to create one.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] tracking-wider sticky top-0 z-10">
                      <tr>
                        <th className="p-2.5">Backup Scope</th>
                        <th className="p-2.5">File Name</th>
                        <th className="p-2.5">Date &amp; Time</th>
                        <th className="p-2.5">Records</th>
                        <th className="p-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {filteredSnapshots.map((snap) => {
                        const scope = getSnapshotScope(snap);
                        return (
                          <tr key={snap.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-2.5">
                              {scope === 'ppm_schedule' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-200">
                                  <CalendarRange className="w-3 h-3" /> PPM Schedule
                                </span>
                              ) : scope === 'assets' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 border border-blue-200">
                                  <Building2 className="w-3 h-3" /> Asset List
                                </span>
                              ) : scope === 'contractors' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-200">
                                  <Users className="w-3 h-3" /> Contractors
                                </span>
                              ) : scope === 'changelog' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-900 border border-indigo-200">
                                  <History className="w-3 h-3" /> Change Log
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-200">
                                  <Layers className="w-3 h-3" /> Full Database
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-mono text-[11px] font-bold text-slate-900">
                              <span className="truncate max-w-[200px] block" title={snap.fileName}>
                                {snap.fileName}
                              </span>
                            </td>
                            <td className="p-2.5 text-slate-600 text-[11px]">
                              <div>{snap.snapshotDate}</div>
                              <span className="text-[10px] text-slate-400">
                                {new Date(snap.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </td>
                            <td className="p-2.5 text-slate-700 text-[11px]">
                              {scope === 'ppm_schedule' ? (
                                <span className="font-bold text-purple-900">{snap.ppmScheduleCount || snap.ppmScheduleItems?.length || 0} tasks</span>
                              ) : scope === 'contractors' ? (
                                <span className="font-bold text-amber-900">{snap.contractorsCount} vendors</span>
                              ) : scope === 'assets' ? (
                                <span className="font-bold text-blue-900">{snap.assetsCount} assets</span>
                              ) : scope === 'changelog' ? (
                                <span className="font-bold text-indigo-900">{snap.changeLogCount ?? snap.changeLogEntries?.length ?? 0} events</span>
                              ) : (
                                <span>
                                  <strong className="text-slate-900">{snap.assetsCount}</strong> assets • <strong className="text-slate-900">{snap.contractorsCount}</strong> vendors
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadSnapshotJsonFile(snap);
                                    setActionNotice({
                                      type: 'success',
                                      message: `Downloaded backup JSON file: ${snap.fileName}`,
                                    });
                                  }}
                                  className="p-1.5 rounded hover:bg-slate-100 text-blue-800 hover:text-blue-950 transition cursor-pointer"
                                  title="Download JSON file"
                                >
                                  <ArrowDownToLine className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRestoreConfirmSnapshot(snap)}
                                  className="p-1.5 rounded hover:bg-emerald-50 text-emerald-700 hover:text-emerald-900 transition cursor-pointer"
                                  title="Restore from this backup"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSnapshot(snap)}
                                  className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-700 transition cursor-pointer"
                                  title="Delete backup"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Automated Retention Settings */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    id="toggle-auto-snapshot"
                    type="checkbox"
                    checked={autoSnapshotSetting}
                    onChange={(e) => handleToggleAutoSnapshot(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-900"></div>
                </label>
                <span className="font-bold text-slate-700">Auto-trigger daily backup on startup</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    id="toggle-auto-purge"
                    type="checkbox"
                    checked={autoPurgeSetting}
                    onChange={(e) => handleToggleAutoPurge(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-900"></div>
                </label>
                <span className="font-bold text-slate-700">Auto-purge older than 7 daily backups</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Live Cloud Sync (Firebase Firestore) */}
        {activeTab === 'cloud_sync' && (
          <div className="overflow-y-auto space-y-4 pr-1 flex-1">
            {/* Status Indicator Banner */}
            <div
              className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                user && cloudSyncStatus === 'connected'
                  ? 'bg-emerald-50/80 border-emerald-300 text-emerald-900'
                  : cloudSyncStatus === 'syncing'
                  ? 'bg-blue-50/80 border-blue-300 text-blue-900'
                  : cloudSyncStatus === 'quota_exceeded'
                  ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                  : cloudSyncStatus === 'error'
                  ? 'bg-red-50/80 border-red-300 text-red-900'
                  : 'bg-amber-50/80 border-amber-300 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {user && cloudSyncStatus === 'connected' ? (
                  <div className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600"></span>
                  </div>
                ) : cloudSyncStatus === 'syncing' ? (
                  <RefreshCw className="w-4 h-4 text-blue-700 animate-spin" />
                ) : cloudSyncStatus === 'quota_exceeded' ? (
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                ) : (
                  <Radio className="w-4 h-4 text-amber-700" />
                )}
                <div>
                  <p className="text-xs font-black uppercase tracking-wider">
                    {user && cloudSyncStatus === 'connected'
                      ? 'Real-Time Multi-Entity Synchronization Active'
                      : cloudSyncStatus === 'syncing'
                      ? 'Syncing with Firestore...'
                      : cloudSyncStatus === 'quota_exceeded'
                      ? 'Free Daily Quota Exceeded • Local Storage Mode Active'
                      : cloudSyncStatus === 'error'
                      ? 'Connection Error'
                      : 'Cloud Database Ready • Sign In Required'}
                  </p>
                  <p className="text-[11px] font-medium opacity-90">
                    {cloudSyncStatus === 'quota_exceeded'
                      ? 'Firestore daily read limit reached on Spark free tier. All data is securely preserved and operating in offline browser storage.'
                      : user
                      ? `Signed in as ${getUserDisplayName(user)} (${getUserRoleLabel(user)}${user.email ? ' • ' + user.email : ''})`
                      : 'Sign in with your 6-digit PIN or Google Account to enable independent cloud sync for PPM Schedule, Assets, and Contractors.'}
                  </p>
                </div>
              </div>

              <div>
                {user ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <LogOut className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3 py-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In to CAFM</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quota Exceeded Callout with Direct Upgrade Link */}
            {cloudSyncStatus === 'quota_exceeded' && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-950 animate-fadeIn">
                <div className="space-y-0.5">
                  <p className="font-bold">Need continuous real-time cloud sync?</p>
                  <p className="text-[11px] text-amber-800">
                    Free quota resets tomorrow morning. To eliminate daily read limits, enable billing on your Firebase project.
                  </p>
                </div>
                <a
                  href="https://console.firebase.google.com/project/local-alchemy-b07pf/firestore/databases/ai-studio-goodenoughcolleg-a4fd536f-6929-4f6f-8d21-932e940519ab/data?openUpgradeDialog=true"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white shrink-0 transition"
                >
                  <span>Upgrade Dialog</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold">Sync Error: </strong>
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {/* 3 Dedicated Cloud Synchronization Panels */}
            <div className="space-y-3">
              <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                Independent Cloud Synchronizations (Push &amp; Pull Individually)
              </p>

              {/* 1. PPM Schedule Dedicated Cloud Sync */}
              <div className="p-4 bg-purple-50/60 border-2 border-purple-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-purple-600 text-white shrink-0 mt-0.5 shadow-xs">
                    <CalendarRange className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black uppercase tracking-wide text-purple-950">
                        1. PPM Schedule Cloud Backup &amp; Sync
                      </h4>
                      <span className="px-1.5 py-0.5 bg-purple-200/80 text-purple-900 text-[10px] font-mono font-bold rounded">
                        /ppm_schedules
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Syncs planned service dates, frequencies, contractor assignments, and estimated hours without affecting asset registers or contractor profiles.
                    </p>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px] font-bold">
                      <span className="text-purple-900 font-mono">
                        Local: {localPpmCount} scheduled items
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-purple-700 font-mono">
                        Cloud: {user && cloudSyncStatus === 'connected' ? `${cloudPpmCount} in /ppm_schedules` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePushPpm}
                    disabled={isPushingPpm || !user}
                    className="px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Push local PPM schedules to /ppm_schedules collection"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{isPushingPpm ? 'Pushing...' : 'Sync PPM to Cloud'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePullPpm}
                    disabled={isPullingPpm || !user}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-purple-100 border border-purple-300 text-purple-900 text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                    title="Pull PPM schedule records from cloud"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>{isPullingPpm ? 'Pulling...' : 'Pull PPM'}</span>
                  </button>
                </div>
              </div>

              {/* 2. Asset Register Dedicated Cloud Sync */}
              <div className="p-4 bg-blue-50/60 border-2 border-blue-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-blue-800 text-white shrink-0 mt-0.5 shadow-xs">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black uppercase tracking-wide text-blue-950">
                        2. Asset Register Cloud Backup &amp; Sync
                      </h4>
                      <span className="px-1.5 py-0.5 bg-blue-200/80 text-blue-900 text-[10px] font-mono font-bold rounded">
                        /assets
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Syncs physical equipment registry, buildings, systems, locations, BSRIA risk scores, and SFG20 tiers.
                    </p>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px] font-bold">
                      <span className="text-blue-900 font-mono">
                        Local: {localAssetsCount} assets
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-blue-700 font-mono">
                        Cloud: {user && cloudSyncStatus === 'connected' ? `${cloudAssetsCount} in /assets` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePushAssets}
                    disabled={isPushingAssets || !user}
                    className="px-3 py-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Push local assets to /assets collection"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{isPushingAssets ? 'Pushing...' : 'Sync Assets to Cloud'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePullAssets}
                    disabled={isPullingAssets || !user}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-100 border border-blue-300 text-blue-900 text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                    title="Pull assets from cloud"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>{isPullingAssets ? 'Pulling...' : 'Pull Assets'}</span>
                  </button>
                </div>
              </div>

              {/* 3. Contractors Dedicated Cloud Sync */}
              <div className="p-4 bg-amber-50/60 border-2 border-amber-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-amber-600 text-white shrink-0 mt-0.5 shadow-xs">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black uppercase tracking-wide text-amber-950">
                        3. Contractors &amp; Suppliers Cloud Sync
                      </h4>
                      <span className="px-1.5 py-0.5 bg-amber-200/80 text-amber-900 text-[10px] font-mono font-bold rounded">
                        /contractors
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Syncs specialist contractor directory, SLA tiers, insurance renewal records, and 24/7 emergency dispatch hotlines.
                    </p>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px] font-bold">
                      <span className="text-amber-900 font-mono">
                        Local: {localContractorsCount} contractors
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-amber-700 font-mono">
                        Cloud: {user && cloudSyncStatus === 'connected' ? `${cloudContractorsCount} in /contractors` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePushContractors}
                    disabled={isPushingContractors || !user}
                    className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Push local contractors to /contractors collection"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{isPushingContractors ? 'Pushing...' : 'Sync Contractors'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePullContractors}
                    disabled={isPullingContractors || !user}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                    title="Pull contractors from cloud"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>{isPullingContractors ? 'Pulling...' : 'Pull Contractors'}</span>
                  </button>
                </div>
              </div>

              {/* 4. Estates CAFM Change Log Dedicated Cloud Sync */}
              {onPushChangeLogsToCloud && onPullChangeLogsFromCloud && (
                <div className="p-4 bg-indigo-50/60 border-2 border-indigo-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-indigo-600 text-white shrink-0 mt-0.5 shadow-xs">
                      <History className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-black uppercase tracking-wide text-indigo-950">
                          4. Estates CAFM Change Log Cloud Sync
                        </h4>
                        <span className="px-1.5 py-0.5 bg-indigo-200/80 text-indigo-900 text-[10px] font-mono font-bold rounded">
                          /changelog
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Syncs all-user modification audit trails, timestamps, and user attributions across every signed-in team member.
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] font-bold">
                        <span className="text-indigo-900 font-mono">
                          Local: {changeLogs.length} audit events
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="text-indigo-700 font-mono">
                          Cloud: {user && cloudSyncStatus === 'connected' ? `${cloudChangeLogsCount} in /changelog` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handlePushChangeLogs}
                      disabled={isPushingChangeLogs || !user}
                      className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Push local change log entries to /changelog collection"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>{isPushingChangeLogs ? 'Pushing...' : 'Sync Change Log'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePullChangeLogs}
                      disabled={isPullingChangeLogs || !user}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-300 text-indigo-900 text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                      title="Pull all-user change log entries from cloud"
                    >
                      <DownloadCloud className="w-3.5 h-3.5" />
                      <span>{isPullingChangeLogs ? 'Pulling...' : 'Pull Change Log'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Comprehensive All-in-One Cloud Push & Pull */}
            {user && (
              <div className="p-3.5 bg-slate-100 border border-slate-300 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-900">Synchronize All Cloud Collections At Once: </span>
                  <span className="text-slate-600">Simultaneously pushes or pulls PPM Schedules, Assets, Contractors, and Change Log.</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePushAll}
                    disabled={isPushingAll}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{isPushingAll ? 'Uploading All...' : 'Sync All to Cloud'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePullAll}
                    disabled={isPullingAll}
                    className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>{isPullingAll ? 'Pulling All...' : 'Pull All from Cloud'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Danger Zone: Permanent System Purge */}
        <div className="pt-2.5 border-t-2 border-red-100 shrink-0">
          <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-red-100 text-red-700 rounded-lg shrink-0">
                <AlertOctagon className="w-4 h-4" />
              </div>
              <div>
                <span className="font-black text-red-950 uppercase tracking-tight">
                  Danger Zone: Complete System Purge
                </span>
                <p className="text-[11px] text-red-800 font-medium">
                  Permanently delete all backups both online and local, clearing all assets, PPM schedules, and contractors.
                </p>
              </div>
            </div>
            <button
              id="btn-footer-purge"
              type="button"
              onClick={() => {
                setPurgeConfirmInput('');
                setIsPurgeModalOpen(true);
              }}
              className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white rounded-lg text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Purge All Data &amp; Backups</span>
            </button>
          </div>
        </div>

        {/* Purge Confirmation Sub-Modal */}
        {isPurgeModalOpen && (
          <div className="fixed inset-0 z-70 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border-2 border-red-600 rounded-xl shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-red-100 text-red-700 shrink-0">
                  <AlertOctagon className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-red-600 text-white">
                      DESTRUCTIVE
                    </span>
                    <span className="text-[11px] font-bold text-red-700 uppercase tracking-wider">
                      IRREVERSIBLE ACTION
                    </span>
                  </div>
                  <h4 className="text-base font-black text-slate-900 uppercase mt-0.5">
                    Permanent System Purge
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 font-medium">
                    This will delete all backups both online and local, and will clear all assets, schedules, and contractors.
                  </p>
                </div>
              </div>

              {/* What will be purged checklist */}
              <div className="bg-red-50/70 border-2 border-red-200 rounded-xl p-3.5 space-y-2 text-xs text-red-950">
                <p className="font-black uppercase tracking-wider text-[11px] text-red-900">
                  The following data will be permanently wiped:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-semibold">
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>All Online Backups (/snapshots)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>All Local Backups (IndexedDB)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>All Assets (/assets &amp; local)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>All PPM Schedules (/ppm_schedules)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>All Contractors &amp; Suppliers (/contractors &amp; local)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>All Change Log Entries (/changelog &amp; local)</span>
                  </div>
                </div>
                {user ? (
                  <p className="text-[10px] text-red-800 pt-1 border-t border-red-200 font-bold">
                    Connected to Firebase: Online Firestore database collections will be purged immediately.
                  </p>
                ) : (
                  <p className="text-[10px] text-amber-800 pt-1 border-t border-amber-200 font-bold">
                    Notice: You are not currently signed in with Google. All local backups, assets, schedules, and contractors will be purged. Sign in if you also want to purge online cloud data.
                  </p>
                )}
              </div>

              {/* Safety Confirmation Input */}
              <div className="space-y-1.5">
                <label htmlFor="input-confirm-purge" className="block text-xs font-black uppercase tracking-wider text-slate-800">
                  Type <span className="text-red-700 font-mono font-black">PURGE</span> to confirm deletion:
                </label>
                <input
                  id="input-confirm-purge"
                  type="text"
                  value={purgeConfirmInput}
                  onChange={(e) => setPurgeConfirmInput(e.target.value)}
                  placeholder="Type PURGE here..."
                  className="w-full px-3 py-2 text-xs font-bold font-mono uppercase bg-slate-50 border-2 border-slate-300 rounded-lg focus:bg-white focus:border-red-600 outline-none text-slate-900"
                  autoFocus
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsPurgeModalOpen(false);
                    setPurgeConfirmInput('');
                  }}
                  disabled={isPurging}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-confirm-purge-execute"
                  type="button"
                  onClick={handleExecutePurge}
                  disabled={purgeConfirmInput.trim() !== 'PURGE' || isPurging}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  {isPurging ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Purging All Data...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Permanently Purge Everything</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Restore Confirmation Dialog Sub-Modal */}
        {restoreConfirmSnapshot && (
          <div className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border-2 border-amber-400 rounded-xl shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-900 shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black text-slate-900 uppercase">
                    Restore from {restoreConfirmSnapshot.backupType === 'ppm_schedule' ? 'PPM Schedule' : restoreConfirmSnapshot.backupType === 'contractors' ? 'Contractors' : restoreConfirmSnapshot.backupType === 'assets' ? 'Asset Register' : restoreConfirmSnapshot.backupType === 'changelog' ? 'Change Log' : 'Database'} Backup?
                  </h4>
                  <p className="text-xs text-slate-600 mt-1">
                    {restoreConfirmSnapshot.backupType === 'ppm_schedule'
                      ? 'This will update next service dates and PPM frequencies on existing assets without overwriting or deleting non-PPM asset data.'
                      : restoreConfirmSnapshot.backupType === 'contractors'
                      ? 'This will update your contractor directory without affecting the asset list or PPM schedule.'
                      : restoreConfirmSnapshot.backupType === 'assets'
                      ? 'This will restore asset register records in browser storage.'
                      : restoreConfirmSnapshot.backupType === 'changelog'
                      ? 'This will restore recorded Estates CAFM Change Log audit events without altering assets, PPM schedules, or contractors.'
                      : 'This will replace current assets and contractors with this complete snapshot.'}
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">File Name:</span>
                  <span className="font-mono font-bold text-slate-900 truncate max-w-[200px]">
                    {restoreConfirmSnapshot.fileName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Backup Scope:</span>
                  <span className="font-bold text-blue-900 uppercase">
                    {restoreConfirmSnapshot.backupType || 'Full System'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Records in Backup:</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {restoreConfirmSnapshot.backupType === 'changelog'
                      ? `${restoreConfirmSnapshot.changeLogCount ?? restoreConfirmSnapshot.changeLogEntries?.length ?? 0} audit events`
                      : restoreConfirmSnapshot.ppmScheduleCount
                      ? `${restoreConfirmSnapshot.ppmScheduleCount} PPM tasks`
                      : `${restoreConfirmSnapshot.assetsCount} assets, ${restoreConfirmSnapshot.contractorsCount} vendors`}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRestoreConfirmSnapshot(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs"
                >
                  Confirm Restore
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
