import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AssetItem, FilterState, PPMFrequency, SFG20Tier, BSRIARisk, AssetStatus, ContractorSupplier, ContractorStatus, DatabaseSnapshot, CalloutRecord, PersonalJob, PersonalJobPriority, PersonalJobStage, ManagedTeamMember } from './types';
import { 
  loadStoredAssets, 
  saveAssetsToStorage, 
  resetAssetsToDefault, 
  calculateSummaryStats,
  loadStoredContractors,
  saveContractorsToStorage,
  resetContractorsToDefault,
  sanitizeDocId,
  purgeSystemStorage,
  isSystemPurged,
  clearPurgedSentinel,
  doesAssetMatchContractor,
} from './utils/storage';
import { loadCalloutsFromStorage, saveCalloutsToStorage, migrateCalloutDatesAwayFromNovDec } from './utils/calloutStorage';
import {
  loadPersonalJobsForUser,
  savePersonalJobsForUser,
  sortPersonalJobs,
  hasSeededPersonalJobExamples,
  markPersonalJobExamplesSeeded,
} from './utils/personalJobsStorage';
import { generateRandomExamplePersonalJobs } from './data/examplePersonalJobs';
import { INITIAL_GOODENOUGH_CALLOUTS } from './data/defaultCallouts';
import { checkAndTriggerDailyAutoSnapshot, clearAllStoredSnapshots } from './utils/snapshotManager';
import { exportToExcel, exportToCsv } from './utils/excelParser';
import { generateAssetListPdf } from './utils/pdfGenerator';
import { DEFAULT_BUILDINGS, STANDARD_ASSET_SYSTEMS, toNaturalLanguageSystem, isUnassignedBuilding } from './utils/assetSystems';
import { getSFG20Meaning, getSFG20Code, inferSFG20Frequency } from './utils/sfg20Codes';
import { 
  Trash2, 
  AlertTriangle, 
  RotateCcw, 
  X, 
  Clock, 
  Check, 
  QrCode,
  CloudDownload,
  CalendarRange,
  ArrowRight,
  PhoneCall
} from 'lucide-react';
import { Header } from './components/Header';
import { SummaryCards } from './components/SummaryCards';
import { FilterToolbar } from './components/FilterToolbar';
import { AssetTable } from './components/AssetTable';
import { AssetEditWindowModal } from './components/AssetEditWindowModal';
import { BatchEditModal } from './components/BatchEditModal';
import { FileUploadModal } from './components/FileUploadModal';
import { ImportPpmScheduleModal, ImportPpmSummary } from './components/ImportPpmScheduleModal';
import { DeletePpmScheduleModal } from './components/DeletePpmScheduleModal';
import { exportPpmScheduleToExcel } from './utils/ppmScheduleImporter';
import { FrameworkGuideModal } from './components/FrameworkGuideModal';
import { UserGuideModal } from './components/UserGuideModal';
import { OverdueAlertBanner } from './components/OverdueAlertBanner';
import { AssetPassportModal } from './components/AssetPassportModal';
import { QRStickerModal } from './components/QRStickerModal';
import { AssetCreationWindowModal } from './components/AssetCreationWindowModal';
import { CloneAssetConfirmationModal } from './components/CloneAssetConfirmationModal';
import { ContractorsView } from './components/contractors/ContractorsView';
import { ContractorModal } from './components/contractors/ContractorModal';
import { ContractorPassportModal } from './components/contractors/ContractorPassportModal';
import { ContractorImportModal } from './components/contractors/ContractorImportModal';
import { EmergencyDirectoryModal } from './components/contractors/EmergencyDirectoryModal';
import { ContractorDeleteConfirmModal } from './components/contractors/ContractorDeleteConfirmModal';
import { CalloutLogView } from './components/callouts/CalloutLogView';
import { NewCalloutModal } from './components/callouts/NewCalloutModal';
import { UpdateCalloutModal } from './components/callouts/UpdateCalloutModal';
import { CalloutDetailModal } from './components/callouts/CalloutDetailModal';
import { PersonalJobTrackerView } from './components/personal-jobs/PersonalJobTrackerView';
import { PersonalJobModal } from './components/personal-jobs/PersonalJobModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { RestoreBackupModal } from './components/RestoreBackupModal';
import { useBodyScrollLock } from './hooks/useBodyScrollLock';
import { useTheme } from './hooks/useTheme';
import { loadSessionChanges, saveSessionChanges, mergeAndSortChangeLogs, recordSessionChange, clearSessionChanges } from './data/appChanges';
import { SessionChangeLogEntry } from './types';
import { User } from 'firebase/auth';
import { GoogleSignInPromptModal } from './components/auth/GoogleSignInPromptModal';
import { ChangeLogView } from './components/changelog/ChangeLogView';
import { UserManagementView, AddTeamMemberInput } from './components/admin/UserManagementView';
import { QuotaExceededBanner } from './components/QuotaExceededBanner';
import { 
  clearLegacyPinStorage,
  DEFAULT_MANAGED_TEAM_MEMBERS,
  extractPinUsername,
  getFormattedUserIdentity,
  getUserDisplayName,
  getUserInitials,
  isAdminUser,
  isPinUser,
  isTeamMembersRosterCleared,
  loadStoredTeamMembers,
  saveTeamMembersToStorage,
  setTeamMembersRosterCleared,
  sortTeamMembers,
  teamMemberDocIdFromUsername,
} from './utils/userAuth';
import {
  auth,
  testConnection,
  subscribeToAuth,
  loginWithGoogle,
  loginWithPin,
  createAccountWithPin,
  logoutUser,
  subscribeToAssets,
  subscribeToContractors,
  subscribeToPpmSchedules,
  subscribeToCallouts,
  subscribeToChangeLogs,
  subscribeToPersonalJobs,
  subscribeToTeamMembers,
  saveAssetToCloud,
  deleteAssetFromCloud,
  seedAssetsToCloud,
  saveContractorToCloud,
  deleteContractorFromCloud,
  seedContractorsToCloud,
  seedPpmSchedulesToCloud,
  saveCalloutToCloud,
  deleteCalloutFromCloud,
  seedCalloutsToCloud,
  seedChangeLogsToCloud,
  clearChangeLogsFromCloud,
  savePersonalJobToCloud,
  deletePersonalJobFromCloud,
  seedPersonalJobsToCloud,
  saveTeamMemberToCloud,
  deleteTeamMemberFromCloud,
  seedTeamMembersToCloud,
  provisionPinAccountForUser,
  fetchAssetsFromCloud,
  fetchContractorsFromCloud,
  fetchPpmSchedulesFromCloud,
  fetchCalloutsFromCloud,
  fetchChangeLogsFromCloud,
  getCloudAssetCount,
  getCloudContractorCount,
  getCloudPpmScheduleCount,
  extractPpmScheduleItems,
  applyPpmSchedulesToAssets,
  purgeAllCloudData,
  setCloudPurgeActive,
  isCloudPurgeInProgress,
  isFirestoreQuotaError,
  withTimeout,
} from './firebase';

const INITIAL_FILTERS: FilterState = {
  searchQuery: '',
  building: '',
  location: '',
  assetSystem: '',
  sfg20Tier: '',
  sfg20Code: '',
  bsriaRisk: '',
  assetStatus: '',
  assetGroupFilter: 'physical_only', // Default to physical assets to prevent inflated counts
  ppmFrequency: '',
  ppmDueStatus: 'all',
  costCentre: '',
  assignedContractor: '',
};

export default function App() {
  const { theme, setTheme } = useTheme();
  const [assets, setAssets] = useState<AssetItem[]>(() => loadStoredAssets());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [activeView, setActiveView] = useState<'table' | 'risk-intelligence' | 'contractors' | 'callouts' | 'my-jobs' | 'changelog' | 'users'>('table');
  const [teamMembers, setTeamMembers] = useState<ManagedTeamMember[]>(() => loadStoredTeamMembers());
  const [hasLoadedTeamMembersFromCloud, setHasLoadedTeamMembersFromCloud] = useState<boolean>(false);
  const [accessRevokedMessage, setAccessRevokedMessage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<string>(() =>
    new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  // Contractors & Suppliers Module State
  const [contractors, setContractors] = useState<ContractorSupplier[]>(() => loadStoredContractors());
  const [isContractorModalOpen, setIsContractorModalOpen] = useState<boolean>(false);
  const [contractorToEdit, setContractorToEdit] = useState<ContractorSupplier | null>(null);
  const [viewingContractorPassport, setViewingContractorPassport] = useState<ContractorSupplier | null>(null);
  const [isContractorImportModalOpen, setIsContractorImportModalOpen] = useState<boolean>(false);
  const [contractorImportNotice, setContractorImportNotice] = useState<{ count: number; mode: string } | null>(null);
  const [isEmergencyDirectoryOpen, setIsEmergencyDirectoryOpen] = useState<boolean>(false);
  const [deletingContractor, setDeletingContractor] = useState<ContractorSupplier | null>(null);

  // Callouts & Breakdown Defect Log Module State
  const [callouts, setCallouts] = useState<CalloutRecord[]>(() => loadCalloutsFromStorage());
  const [isNewCalloutOpen, setIsNewCalloutOpen] = useState<boolean>(false);
  const [calloutToUpdate, setCalloutToUpdate] = useState<CalloutRecord | null>(null);
  const [viewingCalloutDetail, setViewingCalloutDetail] = useState<CalloutRecord | null>(null);
  const [preselectedAssetIdForCallout, setPreselectedAssetIdForCallout] = useState<string | undefined>(undefined);
  const [cloudCalloutsCount, setCloudCalloutsCount] = useState<number>(0);

  // Private Per-User Personal Job Tracker State (never logged to shared Change Log)
  const [personalJobs, setPersonalJobs] = useState<PersonalJob[]>([]);
  const [isPersonalJobModalOpen, setIsPersonalJobModalOpen] = useState<boolean>(false);
  const [personalJobToEdit, setPersonalJobToEdit] = useState<PersonalJob | null>(null);
  const [personalJobDefaultStage, setPersonalJobDefaultStage] = useState<PersonalJobStage>('aware');

  // Modals & Passport / QR State
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [isNewAssetOpen, setIsNewAssetOpen] = useState<boolean>(false);
  const [newlyCreatedAssetId, setNewlyCreatedAssetId] = useState<string | null>(null);
  const [createdSuccessNotice, setCreatedSuccessNotice] = useState<{ asset: AssetItem } | null>(null);
  const [assetsToClone, setAssetsToClone] = useState<AssetItem[] | null>(null);
  const [cloneSuccessNotice, setCloneSuccessNotice] = useState<{ count: number; firstCode: string } | null>(null);
  const [viewingPassportAsset, setViewingPassportAsset] = useState<AssetItem | null>(null);
  const [qrStickerAssets, setQrStickerAssets] = useState<AssetItem[] | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [isPpmScheduleImportOpen, setIsPpmScheduleImportOpen] = useState<boolean>(false);
  const [isDeletePpmScheduleModalOpen, setIsDeletePpmScheduleModalOpen] = useState<boolean>(false);
  const [ppmDeleteSuccessNotice, setPpmDeleteSuccessNotice] = useState<{
    count: number;
    scope: string;
    resetFrequency: boolean;
  } | null>(null);
  const [ppmImportSuccessNotice, setPpmImportSuccessNotice] = useState<{
    fileName: string;
    totalRows: number;
    matchedCount: number;
    updatedCount: number;
    createdCount: number;
  } | null>(null);
  const [isBatchOpen, setIsBatchOpen] = useState<boolean>(false);
  const [isBatchDeleteConfirmOpen, setIsBatchDeleteConfirmOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [undoImportState, setUndoImportState] = useState<{
    type: 'assets' | 'ppm' | 'contractors';
    previousAssets: AssetItem[];
    previousContractors: ContractorSupplier[];
    label: string;
  } | null>(null);
  const [restoreSuccessNotice, setRestoreSuccessNotice] = useState<{
    title: string;
    source: string;
    assetsCount: number;
    contractorsCount: number;
    canUndo?: boolean;
  } | null>(null);
  const [isFrameworkGuideOpen, setIsFrameworkGuideOpen] = useState<boolean>(false);
  const [isUserGuideOpen, setIsUserGuideOpen] = useState<boolean>(false);
  const [sessionChanges, setSessionChanges] = useState<SessionChangeLogEntry[]>(() => loadSessionChanges());

  // Google Authentication & Read-Only Protection State
  const [isSignInPromptOpen, setIsSignInPromptOpen] = useState<boolean>(false);
  const [signInPromptAction, setSignInPromptAction] = useState<string>('make changes to the estates database');

  // One-time cleanup of legacy PIN storage
  useEffect(() => {
    clearLegacyPinStorage();
  }, []);

  // Guard mutation actions: prompts Google Sign-In if unauthenticated
  const requireAuth = (actionDescription: string = 'make changes'): boolean => {
    if (!user) {
      setSignInPromptAction(actionDescription);
      setIsSignInPromptOpen(true);
      return false;
    }
    return true;
  };

  const [lastSaved, setLastSaved] = useState<Date>(() => new Date());
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  // Multi-User Cloud DB Synchronization State (Firebase)
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded'>('disconnected');
  const [cloudAssetsCount, setCloudAssetsCount] = useState<number>(0);
  const [cloudContractorsCount, setCloudContractorsCount] = useState<number>(0);
  const [cloudPpmCount, setCloudPpmCount] = useState<number>(0);
  const [cloudChangeLogsCount, setCloudChangeLogsCount] = useState<number>(0);
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<Date | null>(null);
  const [isCloudSyncModalOpen, setIsCloudSyncModalOpen] = useState<boolean>(false);
  const [cloudErrorMessage, setCloudErrorMessage] = useState<string | null>(null);

  // Computed count of assets currently configured with PPM schedules
  const localPpmCount = useMemo(
    () => assets.filter((a) => Boolean(a.nextServiceDate || a.ppmFrequency || a.assignedContractor)).length,
    [assets]
  );

  // Lock background window scrolling whenever ANY modal window is open while authenticated
  const isAnyModalOpen = Boolean(
    user && (
      isContractorModalOpen ||
      viewingContractorPassport ||
      isContractorImportModalOpen ||
      isEmergencyDirectoryOpen ||
      deletingContractor ||
      isNewCalloutOpen ||
      Boolean(calloutToUpdate) ||
      Boolean(viewingCalloutDetail) ||
      editingAsset ||
      isNewAssetOpen ||
      assetsToClone ||
      viewingPassportAsset ||
      qrStickerAssets ||
      isUploadOpen ||
      isPpmScheduleImportOpen ||
      isBatchOpen ||
      isBatchDeleteConfirmOpen ||
      isResetConfirmOpen ||
      isFrameworkGuideOpen ||
      isUserGuideOpen ||
      isCloudSyncModalOpen ||
      isSignInPromptOpen ||
      isPersonalJobModalOpen
    )
  );
  useBodyScrollLock(isAnyModalOpen);

  // Identity helper for stamping audit trails and cloud records
  const isAdmin = isAdminUser(user);
  const currentIdentity = user ? getFormattedUserIdentity(user) : 'Estates Staff';
  const currentUserDisplayName = user ? getUserDisplayName(user) : 'Estates Staff';
  const assetsRef = useRef<AssetItem[]>(assets);
  assetsRef.current = assets;
  const currentUserDisplayNameRef = useRef<string>(currentUserDisplayName);
  currentUserDisplayNameRef.current = currentUserDisplayName;

  // Test connection on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = subscribeToAuth((currentUser) => {
      setUser(currentUser);
      setIsAuthChecking(false);
      if (currentUser) {
        setCloudSyncStatus('syncing');
      } else {
        setCloudSyncStatus('disconnected');
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Team Members roster subscription (runs even before sign-in so Sign-In dropdown stays live)
  useEffect(() => {
    if (cloudSyncStatus === 'quota_exceeded') return;

    let isUnsubscribed = false;
    let hasAttemptedInitialSeed = false;

    const unsubTeamMembers = subscribeToTeamMembers(
      (cloudMembers) => {
        if (isUnsubscribed) return;

        if (cloudMembers.length > 0) {
          setTeamMembersRosterCleared(false);
          const sorted = sortTeamMembers(cloudMembers);
          setTeamMembers(sorted);
          saveTeamMembersToStorage(sorted);
          setHasLoadedTeamMembersFromCloud(true);
          return;
        }

        // Cloud /team_members collection is currently empty
        if (isTeamMembersRosterCleared()) {
          setTeamMembers([]);
          saveTeamMembersToStorage([]);
          setHasLoadedTeamMembersFromCloud(true);
          return;
        }

        // First-time Admin sign-in: seed the 3 baseline team members into Firestore so they can be managed
        if (user && isAdminUser(user) && !hasAttemptedInitialSeed) {
          hasAttemptedInitialSeed = true;
          const defaults = sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS);
          setTeamMembers(defaults);
          saveTeamMembersToStorage(defaults);
          setHasLoadedTeamMembersFromCloud(true);
          seedTeamMembersToCloud(defaults).catch((err) => {
            console.warn('Could not auto-seed baseline team members to Firestore:', err);
          });
          return;
        }

        // Before initial Admin seed, preserve baseline local list without revoking existing PIN users
        const fallback = sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS);
        setTeamMembers(fallback);
        saveTeamMembersToStorage(fallback);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.warn('Firestore team_members subscription error:', err);
      }
    );

    return () => {
      isUnsubscribed = true;
      unsubTeamMembers();
    };
  }, [user?.uid, cloudSyncStatus]);

  // Enforce Admin-only route guard & live access revocation for removed PIN users
  useEffect(() => {
    if (user && !isAdminUser(user) && activeView === 'users') {
      setActiveView('table');
    }

    if (!user || !isPinUser(user) || !hasLoadedTeamMembersFromCloud) {
      return;
    }

    const pinHandle = extractPinUsername(user);
    if (!pinHandle) return;

    const isStillAuthorized = teamMembers.some(
      (m) => m.username.toLowerCase().trim() === pinHandle
    );

    if (!isStillAuthorized) {
      logoutUser()
        .catch((err) => console.warn('Auto sign-out for removed user failed:', err))
        .finally(() => {
          setUser(null);
          setPersonalJobs([]);
          setIsPersonalJobModalOpen(false);
          setPersonalJobToEdit(null);
          setActiveView('table');
          setCloudSyncStatus('disconnected');
          setAccessRevokedMessage(
            'Your team member access has been removed by an administrator. Contact your Estates Administrator if you still need access.'
          );
        });
    }
  }, [user, teamMembers, hasLoadedTeamMembersFromCloud, activeView]);

  // Real-time Firestore synchronization for assets, contractors, PPM schedules, callouts, and change log
  useEffect(() => {
    if (!user) return;

    // If quota was already exceeded in this session, pause listeners to prevent error loops
    if (cloudSyncStatus === 'quota_exceeded') return;

    setCloudSyncStatus('syncing');

    let isUnsubscribed = false;
    let hasSyncedLocalLogs = false;
    let unsubAssets: (() => void) | null = null;
    let unsubContractors: (() => void) | null = null;
    let unsubPpm: (() => void) | null = null;
    let unsubCallouts: (() => void) | null = null;
    let unsubChangeLogs: (() => void) | null = null;

    const handleQuotaExceeded = () => {
      if (isUnsubscribed) return;
      isUnsubscribed = true;
      if (unsubAssets) unsubAssets();
      if (unsubContractors) unsubContractors();
      if (unsubPpm) unsubPpm();
      if (unsubCallouts) unsubCallouts();
      if (unsubChangeLogs) unsubChangeLogs();
      setCloudSyncStatus('quota_exceeded');
      setCloudErrorMessage(
        "Free daily Firestore read quota exceeded. Cloud sync is paused and the app is operating smoothly in local storage mode."
      );
    };

    unsubAssets = subscribeToAssets(
      (cloudAssets) => {
        if (isUnsubscribed) return;
        setCloudAssetsCount(cloudAssets.length);
        setLastCloudSyncTime(new Date());
        setCloudSyncStatus('connected');
        setCloudErrorMessage(null);

        // While a cloud purge is actively running, ignore intermediate batch updates
        if (isCloudPurgeInProgress()) {
          return;
        }

        if (cloudAssets.length > 0) {
          clearPurgedSentinel();
          setAssets(cloudAssets);
          saveAssetsToStorage(cloudAssets);
        } else {
          // Cloud collection is empty (e.g. after purge or initial blank state)
          setAssets([]);
          saveAssetsToStorage([]);
        }
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          handleQuotaExceeded();
          return;
        }
        console.error('Firestore assets subscription error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err.message);
      }
    );

    unsubContractors = subscribeToContractors(
      (cloudContractors) => {
        if (isUnsubscribed) return;
        setCloudContractorsCount(cloudContractors.length);

        if (isCloudPurgeInProgress()) {
          return;
        }

        if (cloudContractors.length > 0) {
          clearPurgedSentinel();
          setContractors(cloudContractors);
          saveContractorsToStorage(cloudContractors);
        } else {
          setContractors([]);
          saveContractorsToStorage([]);
        }
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          handleQuotaExceeded();
          return;
        }
        console.error('Firestore contractors subscription error:', err);
      }
    );

    unsubPpm = subscribeToPpmSchedules(
      (cloudPpmItems) => {
        if (isUnsubscribed) return;
        setCloudPpmCount(cloudPpmItems.length);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          handleQuotaExceeded();
          return;
        }
        console.error('Firestore PPM schedules subscription error:', err);
      }
    );

    unsubCallouts = subscribeToCallouts(
      (cloudCallouts) => {
        if (isUnsubscribed) return;
        setCloudCalloutsCount(cloudCallouts.length);

        if (isCloudPurgeInProgress()) {
          return;
        }

        if (cloudCallouts.length >= 75) {
          clearPurgedSentinel();
          const { migrated, hasChanges } = migrateCalloutDatesAwayFromNovDec(cloudCallouts);
          setCallouts(migrated);
          saveCalloutsToStorage(migrated);
          if (user && hasChanges) {
            seedCalloutsToCloud(migrated, currentIdentity).catch((err) => {
              console.warn('Sync migrated cloud callouts error:', err);
            });
          }
        } else if (cloudCallouts.length > 0) {
          // Cloud has legacy callouts (< 75). Merge with the 75 realistic records so all 75 show
          clearPurgedSentinel();
          const existingIds = new Set(cloudCallouts.map((c) => c.id));
          const missing = INITIAL_GOODENOUGH_CALLOUTS.filter((c) => !existingIds.has(c.id));
          const fullList = [...cloudCallouts, ...missing];
          const { migrated } = migrateCalloutDatesAwayFromNovDec(fullList);
          setCallouts(migrated);
          saveCalloutsToStorage(migrated);
          // Auto-seed missing callouts to Firestore so all sessions and devices receive them
          if (user) {
            seedCalloutsToCloud(migrated, currentIdentity).catch((err) => {
              console.warn('Auto-syncing missing callouts to Firestore:', err);
            });
          }
        } else {
          // Cloud callouts collection is empty. Seed all 75 default callouts to Firestore
          clearPurgedSentinel();
          setCallouts(INITIAL_GOODENOUGH_CALLOUTS);
          saveCalloutsToStorage(INITIAL_GOODENOUGH_CALLOUTS);
          if (user) {
            seedCalloutsToCloud(INITIAL_GOODENOUGH_CALLOUTS, currentIdentity).catch((err) => {
              console.warn('Auto-seeding initial 75 callouts to Firestore:', err);
            });
          }
        }
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          handleQuotaExceeded();
          return;
        }
        console.error('Firestore callouts subscription error:', err);
      }
    );

    unsubChangeLogs = subscribeToChangeLogs(
      (cloudLogs) => {
        if (isUnsubscribed) return;
        setCloudChangeLogsCount(cloudLogs.length);

        if (isCloudPurgeInProgress()) {
          return;
        }

        if (!hasSyncedLocalLogs) {
          hasSyncedLocalLogs = true;
          const localLogs = loadSessionChanges();
          const cloudIds = new Set(cloudLogs.map((l) => l.id));
          const missingLocal = localLogs.filter((l) => l.id && !cloudIds.has(l.id));
          if (missingLocal.length > 0 && !isSystemPurged()) {
            seedChangeLogsToCloud(missingLocal).catch((err) => {
              console.warn('Could not push unsynced local change log entries:', err);
            });
          }
          const merged = mergeAndSortChangeLogs(cloudLogs, localLogs);
          setSessionChanges(merged);
          saveSessionChanges(merged);
          return;
        }

        if (cloudLogs.length > 0) {
          clearPurgedSentinel();
        }
        setSessionChanges(cloudLogs);
        saveSessionChanges(cloudLogs);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          handleQuotaExceeded();
          return;
        }
        console.error('Firestore change log subscription error:', err);
      }
    );

    return () => {
      isUnsubscribed = true;
      if (unsubAssets) unsubAssets();
      if (unsubContractors) unsubContractors();
      if (unsubPpm) unsubPpm();
      if (unsubCallouts) unsubCallouts();
      if (unsubChangeLogs) unsubChangeLogs();
    };
  }, [user]);

  // Strict ownerUid-isolated subscription for Personal Job Tracker (never merged across users or written to Change Log)
  useEffect(() => {
    const ownerUid = user?.uid;
    if (!ownerUid) {
      setPersonalJobs([]);
      setIsPersonalJobModalOpen(false);
      setPersonalJobToEdit(null);
      return;
    }

    const cached = loadPersonalJobsForUser(ownerUid);
    setPersonalJobs(cached);

    if (cloudSyncStatus === 'quota_exceeded') {
      if (cached.some((j) => j.id.startsWith('JOB-EX-'))) {
        markPersonalJobExamplesSeeded(ownerUid);
      } else if (!hasSeededPersonalJobExamples(ownerUid)) {
        markPersonalJobExamplesSeeded(ownerUid);
        const examples = generateRandomExamplePersonalJobs({
          ownerUid,
          ownerName: currentUserDisplayNameRef.current,
          assets: assetsRef.current,
          perStageCount: 2,
          excludeTitles: cached.map((j) => j.title),
        });
        const sorted = sortPersonalJobs([...cached, ...examples]);
        setPersonalJobs(sorted);
        savePersonalJobsForUser(ownerUid, sorted);
      }
      return;
    }

    let isUnsubscribed = false;
    let hasSyncedLocalJobs = false;

    const unsubPersonalJobs = subscribeToPersonalJobs(
      ownerUid,
      (cloudJobs) => {
        if (isUnsubscribed) return;

        if (!hasSyncedLocalJobs) {
          hasSyncedLocalJobs = true;
          const localJobs = loadPersonalJobsForUser(ownerUid);
          const cloudIds = new Set(cloudJobs.map((j) => j.id));
          const missingLocal = localJobs.filter((j) => j.ownerUid === ownerUid && !cloudIds.has(j.id));

          const mergedMap = new Map<string, PersonalJob>();
          for (const item of missingLocal) mergedMap.set(item.id, item);
          for (const item of cloudJobs) {
            if (item.ownerUid === ownerUid) mergedMap.set(item.id, item);
          }

          let initialExamples: PersonalJob[] = [];
          const existingMerged = Array.from(mergedMap.values());
          if (existingMerged.some((j) => j.id.startsWith('JOB-EX-'))) {
            markPersonalJobExamplesSeeded(ownerUid);
          } else if (!hasSeededPersonalJobExamples(ownerUid)) {
            markPersonalJobExamplesSeeded(ownerUid);
            initialExamples = generateRandomExamplePersonalJobs({
              ownerUid,
              ownerName: currentUserDisplayNameRef.current,
              assets: assetsRef.current,
              perStageCount: 2,
              excludeTitles: existingMerged.map((j) => j.title),
            });
            for (const ex of initialExamples) mergedMap.set(ex.id, ex);
          }

          const toSeedCloud = [...missingLocal, ...initialExamples];
          if (toSeedCloud.length > 0) {
            seedPersonalJobsToCloud(toSeedCloud, ownerUid).catch((err) => {
              if (isFirestoreQuotaError(err)) {
                setCloudSyncStatus('quota_exceeded');
                return;
              }
              console.warn('Could not sync personal jobs to cloud:', err);
            });
          }

          const sorted = sortPersonalJobs(Array.from(mergedMap.values()));
          setPersonalJobs(sorted);
          savePersonalJobsForUser(ownerUid, sorted);
          return;
        }

        const sorted = sortPersonalJobs(cloudJobs.filter((j) => j.ownerUid === ownerUid));
        setPersonalJobs(sorted);
        savePersonalJobsForUser(ownerUid, sorted);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Firestore personal jobs subscription error:', err);
      }
    );

    return () => {
      isUnsubscribed = true;
      unsubPersonalJobs();
    };
  }, [user?.uid, cloudSyncStatus]);

  const handleSignInWithGoogle = async () => {
    try {
      setAccessRevokedMessage(null);
      setCloudSyncStatus('syncing');
      setCloudErrorMessage(null);
      const signedInUser = await loginWithGoogle();
      setUser(signedInUser);
      setIsSignInPromptOpen(false);

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const identity = getFormattedUserIdentity(signedInUser);
      const logged = recordSessionChange(
        'update',
        `Google Sign-In: ${identity}`,
        `Authenticated via Google Account on ${dateStr} at ${timeStr}`,
        { userName: identity }
      );
      setSessionChanges((prev) => [logged, ...prev]);

      await handlePullFromCloud();
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Sign in failed:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handleSignInWithPin = async (selectedUser: string, pin: string) => {
    const normalizedHandle = selectedUser.trim().toLowerCase();
    const isAuthorizedMember = teamMembers.some(
      (m) => m.username.toLowerCase().trim() === normalizedHandle
    );
    if (!isAuthorizedMember) {
      throw new Error('This team member is not authorized to sign in. Contact an administrator.');
    }

    try {
      setAccessRevokedMessage(null);
      setCloudSyncStatus('syncing');
      setCloudErrorMessage(null);
      const signedInUser = await loginWithPin(normalizedHandle, pin);
      setUser(signedInUser);
      setIsSignInPromptOpen(false);

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const identity = getFormattedUserIdentity(signedInUser);
      const logged = recordSessionChange(
        'update',
        `PIN Sign-In: ${identity}`,
        `Team member authenticated via 6-digit PIN on ${dateStr} at ${timeStr}`,
        { userName: identity }
      );
      setSessionChanges((prev) => [logged, ...prev]);

      await handlePullFromCloud();
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('PIN sign in failed:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handleCreatePinWithUser = async (selectedUser: string, pin: string) => {
    const normalizedHandle = selectedUser.trim().toLowerCase();
    const isAuthorizedMember = teamMembers.some(
      (m) => m.username.toLowerCase().trim() === normalizedHandle
    );
    if (!isAuthorizedMember) {
      throw new Error('This team member is not authorized to create a PIN. Contact an administrator.');
    }

    try {
      setAccessRevokedMessage(null);
      setCloudSyncStatus('syncing');
      setCloudErrorMessage(null);
      const signedInUser = await createAccountWithPin(normalizedHandle, pin);
      setUser(signedInUser);
      setIsSignInPromptOpen(false);

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const identity = getFormattedUserIdentity(signedInUser);
      const logged = recordSessionChange(
        'create',
        `New PIN Created: ${identity}`,
        `Team member created initial 6-digit PIN and signed in on ${dateStr} at ${timeStr}`,
        { userName: identity }
      );
      setSessionChanges((prev) => [logged, ...prev]);

      await handlePullFromCloud();
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Create PIN failed:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  // Admin-only User Management CRUD handlers
  const handleAddTeamMember = async (
    input: AddTeamMemberInput
  ): Promise<{ pinStatus: 'created' | 'already_exists' | 'self_setup' }> => {
    if (!user || !isAdminUser(user)) {
      throw new Error('Only an Estates Administrator can add users.');
    }

    const cleanName = input.name.trim();
    const cleanHandle = input.username.trim().toLowerCase();
    const cleanJobTitle = input.jobTitle?.trim() || undefined;
    const nowIso = new Date().toISOString();

    if (cleanName.length < 2 || cleanName.length > 128) {
      throw new Error('Full name must be between 2 and 128 characters.');
    }
    if (!/^[a-z0-9._-]{2,64}$/.test(cleanHandle)) {
      throw new Error('Sign-in handle must be 2-64 characters using lowercase letters, numbers, dots, underscores, or hyphens.');
    }
    if (input.initialPin && !/^\d{6}$/.test(input.initialPin)) {
      throw new Error('Initial PIN must be exactly 6 numeric digits.');
    }

    const duplicate = teamMembers.some(
      (m) => m.username.toLowerCase().trim() === cleanHandle
    );
    if (duplicate) {
      throw new Error(`The sign-in handle "${cleanHandle}" is already registered.`);
    }

    let pinStatus: 'created' | 'already_exists' | 'self_setup' = 'self_setup';
    if (input.initialPin) {
      pinStatus = await provisionPinAccountForUser(cleanHandle, input.initialPin);
    }

    const newMember: ManagedTeamMember = {
      id: teamMemberDocIdFromUsername(cleanHandle),
      username: cleanHandle,
      name: cleanName,
      role: 'standard',
      jobTitle: cleanJobTitle,
      hasPinConfigured: pinStatus === 'created' || pinStatus === 'already_exists',
      createdAt: nowIso,
      createdBy: currentIdentity,
      updatedAt: nowIso,
    };

    await saveTeamMemberToCloud(newMember);
    setTeamMembersRosterCleared(false);
    setTeamMembers((prev) => {
      const next = sortTeamMembers([...prev.filter((m) => m.id !== newMember.id), newMember]);
      saveTeamMembersToStorage(next);
      return next;
    });
    setHasLoadedTeamMembersFromCloud(true);

    const pinSummary =
      pinStatus === 'created'
        ? 'Initial 6-digit PIN provisioned by Administrator.'
        : pinStatus === 'already_exists'
          ? 'Existing PIN credentials retained for this handle.'
          : 'User will set their own 6-digit PIN on first sign-in.';

    const logged = recordSessionChange(
      'create',
      `User Added: ${cleanName}`,
      `Added team member "${cleanName}" (@${cleanHandle}${cleanJobTitle ? ` · ${cleanJobTitle}` : ''}). ${pinSummary}`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);

    return { pinStatus };
  };

  const handleRemoveTeamMember = async (member: ManagedTeamMember): Promise<void> => {
    if (!user || !isAdminUser(user)) {
      throw new Error('Only an Estates Administrator can remove users.');
    }

    await deleteTeamMemberFromCloud(member.id);

    const remaining = sortTeamMembers(teamMembers.filter((m) => m.id !== member.id));
    if (remaining.length === 0) {
      setTeamMembersRosterCleared(true);
    }
    setTeamMembers(remaining);
    saveTeamMembersToStorage(remaining);
    setHasLoadedTeamMembersFromCloud(true);

    const logged = recordSessionChange(
      'delete',
      `User Removed: ${member.name}`,
      `Removed team member "${member.name}" (@${member.username}) from the authorized Estates CAFM portal roster.`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleRestoreDefaultTeamMembers = async (): Promise<void> => {
    if (!user || !isAdminUser(user)) {
      throw new Error('Only an Estates Administrator can restore default users.');
    }

    const defaults = sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS);
    setTeamMembersRosterCleared(false);
    await seedTeamMembersToCloud(defaults);
    setTeamMembers(defaults);
    saveTeamMembersToStorage(defaults);
    setHasLoadedTeamMembersFromCloud(true);

    const logged = recordSessionChange(
      'create',
      'Default Team Roster Restored',
      `Restored ${defaults.length} default team members (${defaults.map((m) => m.name).join(', ')}).`,
      { count: defaults.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleOpenSignInModal = (actionDesc: string = 'access your estates account') => {
    setSignInPromptAction(actionDesc);
    setIsSignInPromptOpen(true);
  };

  const handleSignOutUser = async () => {
    try {
      if (user) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const identity = getFormattedUserIdentity(user);
        const logged = recordSessionChange(
          'update',
          `Sign-Out: ${identity}`,
          `Signed out from CAFM portal on ${dateStr} at ${timeStr}`,
          { userName: identity }
        );
        setSessionChanges((prev) => [logged, ...prev]);
      }
      await logoutUser();
      setUser(null);
      setCloudSyncStatus('disconnected');
      setIsCloudSyncModalOpen(false);
      setViewingPassportAsset(null);
      setEditingAsset(null);
      setIsNewAssetOpen(false);
      setViewingCalloutDetail(null);
      setCalloutToUpdate(null);
      setIsNewCalloutOpen(false);
      setPersonalJobs([]);
      setIsPersonalJobModalOpen(false);
      setPersonalJobToEdit(null);
      setActiveView('table');
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  // One-time self-healing check: repair any document IDs containing forward slashes or invalid characters
  useEffect(() => {
    let assetsChanged = false;
    const cleanedAssets = assets.map((a) => {
      const safeId = sanitizeDocId(a.id);
      if (safeId !== a.id) {
        assetsChanged = true;
        return { ...a, id: safeId };
      }
      return a;
    });
    if (assetsChanged) {
      setAssets(cleanedAssets);
      saveAssetsToStorage(cleanedAssets);
    }

    let contractorsChanged = false;
    const cleanedContractors = contractors.map((c) => {
      const safeId = sanitizeDocId(c.id);
      if (safeId !== c.id) {
        contractorsChanged = true;
        return { ...c, id: safeId };
      }
      return c;
    });
    if (contractorsChanged) {
      setContractors(cleanedContractors);
      saveContractorsToStorage(cleanedContractors);
    }
  }, []);

  // Self-healing check: ensure full 75 callouts are populated across local and cloud state and no records in Nov/Dec 2026
  useEffect(() => {
    let currentList = callouts;
    let needsSave = false;

    if (currentList.length < 75) {
      const existingIds = new Set(currentList.map((c) => c.id));
      const missing = INITIAL_GOODENOUGH_CALLOUTS.filter((c) => !existingIds.has(c.id));
      currentList = [...currentList, ...missing];
      needsSave = true;
    }

    const { migrated, hasChanges } = migrateCalloutDatesAwayFromNovDec(currentList);
    if (hasChanges || needsSave) {
      setCallouts(migrated);
      saveCalloutsToStorage(migrated);
      if (user) {
        seedCalloutsToCloud(migrated, currentIdentity).catch((err) => {
          console.warn('Mount auto-seed/migrate callouts error:', err);
        });
      }
    }
  }, [user]);

  const handlePushToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const sanitizedAssets = assets.map((a) => ({
        ...a,
        id: sanitizeDocId(a.id),
      }));
      const sanitizedContractors = contractors.map((c) => ({
        ...c,
        id: sanitizeDocId(c.id),
      }));
      const ppmItems = extractPpmScheduleItems(sanitizedAssets);

      setAssets(sanitizedAssets);
      saveAssetsToStorage(sanitizedAssets);
      setContractors(sanitizedContractors);
      saveContractorsToStorage(sanitizedContractors);

      await Promise.all([
        seedAssetsToCloud(sanitizedAssets, currentIdentity),
        seedContractorsToCloud(sanitizedContractors, currentIdentity),
        seedPpmSchedulesToCloud(ppmItems),
        seedCalloutsToCloud(callouts, currentIdentity),
        seedChangeLogsToCloud(sessionChanges),
      ]);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
      setCloudAssetsCount(sanitizedAssets.length);
      setCloudContractorsCount(sanitizedContractors.length);
      setCloudPpmCount(ppmItems.length);
      setCloudCalloutsCount(callouts.length);
      setCloudChangeLogsCount(sessionChanges.length);
    } catch (err) {
      console.error('Push to cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handlePullFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const [cloudAssets, cloudContractors, cloudPpm, cloudCallouts, cloudLogs] = await withTimeout(
        Promise.all([
          fetchAssetsFromCloud(),
          fetchContractorsFromCloud(),
          fetchPpmSchedulesFromCloud(),
          fetchCalloutsFromCloud(),
          fetchChangeLogsFromCloud(),
        ]),
        5000,
        'Cloud connection timed out after 5 seconds'
      );
      let workingAssets = assets;
      if (cloudAssets && cloudAssets.length > 0) {
        clearPurgedSentinel();
        workingAssets = cloudAssets;
        setCloudAssetsCount(cloudAssets.length);
      }
      if (cloudPpm && cloudPpm.length > 0) {
        clearPurgedSentinel();
        workingAssets = applyPpmSchedulesToAssets(workingAssets, cloudPpm);
        setCloudPpmCount(cloudPpm.length);
      }
      if (workingAssets !== assets) {
        setAssets(workingAssets);
        saveAssetsToStorage(workingAssets);
      }
      if (cloudContractors && cloudContractors.length > 0) {
        clearPurgedSentinel();
        setContractors(cloudContractors);
        saveContractorsToStorage(cloudContractors);
        setCloudContractorsCount(cloudContractors.length);
      }
      if (cloudCallouts && cloudCallouts.length > 0) {
        clearPurgedSentinel();
        if (cloudCallouts.length >= 75) {
          setCallouts(cloudCallouts);
          saveCalloutsToStorage(cloudCallouts);
        } else {
          const existingIds = new Set(cloudCallouts.map((c) => c.id));
          const missing = INITIAL_GOODENOUGH_CALLOUTS.filter((c) => !existingIds.has(c.id));
          const fullList = [...cloudCallouts, ...missing];
          setCallouts(fullList);
          saveCalloutsToStorage(fullList);
        }
        setCloudCalloutsCount(cloudCallouts.length);
      }
      if (cloudLogs && cloudLogs.length > 0) {
        clearPurgedSentinel();
        const merged = mergeAndSortChangeLogs(cloudLogs, loadSessionChanges());
        setSessionChanges(merged);
        saveSessionChanges(merged);
        setCloudChangeLogsCount(cloudLogs.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Pull from cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  // One-click manual retry for cloud synchronization
  const handleRetryCloudSync = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      await handlePullFromCloud();
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : 'Cloud connection timed out after 5 seconds');
    }
  };

  // Dedicated PPM Schedule Cloud Push & Pull (Kept strictly separate from Asset Register & Contractors)
  const handlePushPpmToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const ppmItems = extractPpmScheduleItems(assets);
      await seedPpmSchedulesToCloud(ppmItems);
      setCloudPpmCount(ppmItems.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Push PPM schedule to cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handlePullPpmFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudPpm = await fetchPpmSchedulesFromCloud();
      if (cloudPpm && cloudPpm.length > 0) {
        clearPurgedSentinel();
        const updated = applyPpmSchedulesToAssets(assets, cloudPpm);
        setAssets(updated);
        saveAssetsToStorage(updated);
        setCloudPpmCount(cloudPpm.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Pull PPM schedule from cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  // Dedicated Asset Register Cloud Push & Pull
  const handlePushAssetsToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const sanitizedAssets = assets.map((a) => ({
        ...a,
        id: sanitizeDocId(a.id),
      }));
      setAssets(sanitizedAssets);
      saveAssetsToStorage(sanitizedAssets);
      await seedAssetsToCloud(sanitizedAssets);
      setCloudAssetsCount(sanitizedAssets.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Push assets to cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handlePullAssetsFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudAssets = await fetchAssetsFromCloud();
      if (cloudAssets && cloudAssets.length > 0) {
        clearPurgedSentinel();
        setAssets(cloudAssets);
        saveAssetsToStorage(cloudAssets);
        setCloudAssetsCount(cloudAssets.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Pull assets from cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  // Dedicated Contractors Cloud Push & Pull
  const handlePushContractorsToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const sanitizedContractors = contractors.map((c) => ({
        ...c,
        id: sanitizeDocId(c.id),
      }));
      setContractors(sanitizedContractors);
      saveContractorsToStorage(sanitizedContractors);
      await seedContractorsToCloud(sanitizedContractors);
      setCloudContractorsCount(sanitizedContractors.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Push contractors to cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handlePullContractorsFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudContractors = await fetchContractorsFromCloud();
      if (cloudContractors && cloudContractors.length > 0) {
        clearPurgedSentinel();
        setContractors(cloudContractors);
        saveContractorsToStorage(cloudContractors);
        setCloudContractorsCount(cloudContractors.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Pull contractors from cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  // Dedicated Change Log Cloud Push & Pull
  const handlePushChangeLogsToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      await seedChangeLogsToCloud(sessionChanges);
      setCloudChangeLogsCount(sessionChanges.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Push change log to cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handlePullChangeLogsFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudLogs = await fetchChangeLogsFromCloud();
      if (cloudLogs && cloudLogs.length > 0) {
        clearPurgedSentinel();
        const merged = mergeAndSortChangeLogs(cloudLogs, loadSessionChanges());
        setSessionChanges(merged);
        saveSessionChanges(merged);
        setCloudChangeLogsCount(cloudLogs.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Pull change log from cloud error:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  // Restore database from snapshot (supports separate PPM schedule, contractors, changelog, asset list, or full system)
  const handleRestoreSnapshot = (snapshot: DatabaseSnapshot) => {
    clearPurgedSentinel();
    const isChangeLogOnly =
      snapshot.backupType === 'changelog' ||
      (Boolean(snapshot.changeLogEntries?.length) &&
        (!snapshot.assets || snapshot.assets.length === 0) &&
        (!snapshot.contractors || snapshot.contractors.length === 0) &&
        (!snapshot.ppmScheduleItems || snapshot.ppmScheduleItems.length === 0));

    const isPpmOnly =
      snapshot.backupType === 'ppm_schedule' ||
      (Boolean(snapshot.ppmScheduleItems?.length) && (!snapshot.assets || snapshot.assets.length === 0));

    const isContractorsOnly =
      snapshot.backupType === 'contractors' ||
      (Boolean(snapshot.contractors?.length) && (!snapshot.assets || snapshot.assets.length === 0));

    if (isChangeLogOnly) {
      if (!snapshot.changeLogEntries || !Array.isArray(snapshot.changeLogEntries) || snapshot.changeLogEntries.length === 0) {
        throw new Error('Change Log snapshot does not contain any valid change log entries.');
      }
      const restoredLogs = mergeAndSortChangeLogs(snapshot.changeLogEntries, []);
      saveSessionChanges(restoredLogs);
      setSessionChanges(restoredLogs);
      if (user) {
        seedChangeLogsToCloud(restoredLogs).catch((err) => {
          console.warn('Could not sync restored change log entries to cloud:', err);
        });
      }
      const logged = recordSessionChange(
        'update',
        'Change Log Restored from Cloud Backup',
        `Restored ${restoredLogs.length} Change Log audit events from backup "${snapshot.fileName}" (${snapshot.snapshotDate})`,
        { count: restoredLogs.length, userName: currentIdentity }
      );
      setSessionChanges((prev) => mergeAndSortChangeLogs([logged], prev));
      setLastSaved(new Date());
      setRestoreSuccessNotice({
        title: 'Estates CAFM Change Log Restored from Cloud Backup',
        source: snapshot.fileName,
        assetsCount: assets.length,
        contractorsCount: contractors.length,
      });
      return;
    }

    if (isPpmOnly) {
      const ppmItems = snapshot.ppmScheduleItems || [];
      if (ppmItems.length === 0) {
        throw new Error('PPM snapshot does not contain any PPM schedule records.');
      }
      const updatedAssets = applyPpmSchedulesToAssets(assets, ppmItems);
      setAssets(updatedAssets);
      saveAssetsToStorage(updatedAssets);
      recordSessionChange(
        'update',
        'PPM Schedule Restored from Cloud Backup',
        `Restored ${ppmItems.length} PPM scheduled tasks from backup "${snapshot.fileName}" (${snapshot.snapshotDate})`,
        { count: ppmItems.length, userName: currentIdentity }
      );
      setSessionChanges(loadSessionChanges());
      setLastSaved(new Date());
      setRestoreSuccessNotice({
        title: 'PPM Schedule Restored from Cloud Backup',
        source: snapshot.fileName,
        assetsCount: updatedAssets.length,
        contractorsCount: contractors.length,
      });
      return;
    }

    if (isContractorsOnly) {
      if (!snapshot.contractors || !Array.isArray(snapshot.contractors)) {
        throw new Error('Contractors snapshot does not contain valid contractor records.');
      }
      setContractors(snapshot.contractors);
      saveContractorsToStorage(snapshot.contractors);
      recordSessionChange(
        'update',
        'Contractors Restored from Cloud Backup',
        `Restored ${snapshot.contractors.length} contractors from backup "${snapshot.fileName}" (${snapshot.snapshotDate})`,
        { count: snapshot.contractors.length, userName: currentIdentity }
      );
      setSessionChanges(loadSessionChanges());
      setLastSaved(new Date());
      setRestoreSuccessNotice({
        title: 'Contractors Directory Restored from Cloud Backup',
        source: snapshot.fileName,
        assetsCount: assets.length,
        contractorsCount: snapshot.contractors.length,
      });
      return;
    }

    // Default: Asset Register or Full System
    if (!snapshot.assets || !Array.isArray(snapshot.assets)) {
      throw new Error('Snapshot does not contain a valid asset list.');
    }
    let restoredAssets = snapshot.assets;
    if (snapshot.ppmScheduleItems && snapshot.ppmScheduleItems.length > 0) {
      restoredAssets = applyPpmSchedulesToAssets(restoredAssets, snapshot.ppmScheduleItems);
    }
    setAssets(restoredAssets);
    saveAssetsToStorage(restoredAssets);

    if (snapshot.contractors && Array.isArray(snapshot.contractors)) {
      setContractors(snapshot.contractors);
      saveContractorsToStorage(snapshot.contractors);
    }
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    recordSessionChange(
      'reset',
      'Database Restored from Online Backup',
      `Restored ${restoredAssets.length} assets and ${snapshot.contractors?.length || 0} contractors from online backup "${snapshot.fileName}" (${snapshot.snapshotDate})`,
      { count: restoredAssets.length, userName: currentIdentity }
    );
    setSessionChanges(loadSessionChanges());
    setLastSaved(new Date());
    setRestoreSuccessNotice({
      title: 'Database Restored from Online Cloud Backup',
      source: snapshot.fileName,
      assetsCount: restoredAssets.length,
      contractorsCount: snapshot.contractors?.length || contractors.length,
    });
  };

  const handleRestoreLiveCloud = async () => {
    clearPurgedSentinel();
    await handlePullFromCloud();
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    setRestoreSuccessNotice({
      title: 'Database Synchronized from Live Cloud',
      source: 'Firebase Firestore Cloud Database',
      assetsCount: cloudAssetsCount || assets.length,
      contractorsCount: cloudContractorsCount || contractors.length,
    });
  };

  // Permanently purge all backups (both online Firestore and local storage), clearing all assets, schedules, and contractors
  const handlePurgeAll = async (): Promise<{ onlinePurged: boolean; countSummary: string }> => {
    let onlinePurged = false;
    let countSummary = '';

    // 1. Lock purge state across memory and local storage
    setCloudPurgeActive(true);
    purgeSystemStorage();
    setAssets([]);
    setSelectedIds([]);
    setContractors([]);
    clearSessionChanges();
    setSessionChanges([]);
    setFilters(INITIAL_FILTERS);
    setLastSaved(new Date());

    // 2. Purge online Firestore collections if signed in
    if (user) {
      try {
        const counts = await purgeAllCloudData();
        onlinePurged = true;
        countSummary = `${counts.assets} assets, ${counts.ppmSchedules} schedules, ${counts.contractors} contractors, ${counts.changelogs} change log entries, and ${counts.snapshots} backups permanently deleted from Firestore.`;
        setCloudAssetsCount(0);
        setCloudContractorsCount(0);
        setCloudPpmCount(0);
        setCloudChangeLogsCount(0);
        setLastCloudSyncTime(new Date());
      } catch (err) {
        console.error('Failed to purge cloud Firestore data:', err);
        countSummary = `Online purge warning: ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    // 3. Clear all local browser snapshots (IndexedDB & in-memory)
    await clearAllStoredSnapshots();

    // 4. Re-enforce purged local state
    purgeSystemStorage();
    setAssets([]);
    setContractors([]);

    return { onlinePurged, countSummary };
  };

  // Automated daily database snapshot with current date as file name (only while authenticated)
  useEffect(() => {
    if (user && assets.length > 0) {
      checkAndTriggerDailyAutoSnapshot({
        assets,
        contractors,
        userEmail: user.email,
      });
    }
  }, [assets.length, contractors.length, user]);

  // Handle URL deep-linking when QR code is scanned (e.g. ?asset=... or #asset=...)
  useEffect(() => {
    if (assets.length === 0) return;
    const checkUrlParam = () => {
      const params = new URLSearchParams(window.location.search);
      const assetParam = 
        params.get('asset') || 
        params.get('id') || 
        params.get('passport') || 
        (window.location.hash.startsWith('#asset=') ? window.location.hash.replace('#asset=', '') : '') ||
        (window.location.hash.startsWith('#passport=') ? window.location.hash.replace('#passport=', '') : '');

      if (assetParam) {
        const decoded = decodeURIComponent(assetParam).trim().toLowerCase();
        const found = assets.find(
          (a) => a.id.toLowerCase() === decoded || a.assetCode.toLowerCase() === decoded
        );
        if (found) {
          setViewingPassportAsset(found);
        }
      }
    };

    checkUrlParam();
    window.addEventListener('hashchange', checkUrlParam);
    return () => window.removeEventListener('hashchange', checkUrlParam);
  }, [assets]);

  const handleClosePassport = () => {
    setViewingPassportAsset(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('asset') || url.searchParams.has('id') || url.searchParams.has('passport')) {
        url.searchParams.delete('asset');
        url.searchParams.delete('id');
        url.searchParams.delete('passport');
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
      }
      if (window.location.hash && (window.location.hash.startsWith('#asset=') || window.location.hash.startsWith('#passport='))) {
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch {
      // Ignore in strict environments
    }
  };

  // Debounced Sync to localStorage
  useEffect(() => {
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      saveAssetsToStorage(assets);
      setLastSaved(new Date());
      setSaveStatus('saved');
    }, 400);
    return () => clearTimeout(timer);
  }, [assets]);

  // Dynamic unique lists for filter dropdowns
  const EXCLUDED_BUILDINGS = useMemo(() => new Set(['Goodenough Club', 'Mecklenburgh Square Grounds', 'Estate Overheads', 'London House Kitchen']), []);

  const buildings = useMemo(() => {
    const set = new Set<string>(DEFAULT_BUILDINGS.filter((b) => !EXCLUDED_BUILDINGS.has(b)));
    for (const a of assets) {
      if (a.building && !EXCLUDED_BUILDINGS.has(a.building)) {
        if (!isUnassignedBuilding(a.building)) {
          set.add(a.building);
        }
      }
    }
    return Array.from(set).sort();
  }, [assets, EXCLUDED_BUILDINGS]);

  // Count of unassigned assets awaiting building/site allocation
  const unassignedCount = useMemo(() => {
    return assets.filter((a) => isUnassignedBuilding(a.building)).length;
  }, [assets]);

  const systems = useMemo(() => {
    const set = new Set<string>(STANDARD_ASSET_SYSTEMS);
    assets.forEach((a) => {
      if (a.assetSystem) set.add(toNaturalLanguageSystem(a.assetSystem));
    });
    return Array.from(set).sort();
  }, [assets]);

  const costCentres = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a.costCentre && a.costCentre.trim()) {
        set.add(a.costCentre.trim());
      }
    });
    return Array.from(set).sort();
  }, [assets]);

  // Calculate summary stats across all assets
  const summaryStats = useMemo(() => {
    return calculateSummaryStats(assets);
  }, [assets]);

  // Compute overdue assets (physical items past their nextDueDate)
  const overdueAssets = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return assets.filter(
      (a) => !a.isVirtualParent && a.nextDueDate && a.nextDueDate < today
    );
  }, [assets]);

  // Handler to filter directly to overdue assets
  const handleFilterOverdueFromBanner = () => {
    setActiveView('table');
    setFilters((prev) => ({
      ...prev,
      assetGroupFilter: 'physical_only',
      ppmDueStatus: 'overdue',
    }));
  };

  const handleViewScheduleFromBanner = () => {
    setActiveView('table');
  };

  // Filtered Assets Pipeline
  const filteredAssets = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const q = filters.searchQuery.toLowerCase().trim();

    return assets.filter((asset) => {
      // 1. Asset Group Segregation (fast boolean check)
      if (filters.assetGroupFilter === 'physical_only' && asset.isVirtualParent) return false;
      if (filters.assetGroupFilter === 'parents_only' && !asset.isVirtualParent) return false;

      // 2. Status filter (fast string check)
      if (filters.assetStatus && asset.assetStatus !== filters.assetStatus) return false;

      // 3. PPM Frequency filter
      if (filters.ppmFrequency && asset.ppmFrequency !== filters.ppmFrequency) return false;

      // 4. SFG20 Tier filter
      if (filters.sfg20Tier && asset.sfg20Tier !== filters.sfg20Tier) return false;

      // 5. BSRIA Risk filter
      if (filters.bsriaRisk && asset.bsriaRisk !== filters.bsriaRisk) return false;

      // 6. Cost centre filter
      if (filters.costCentre && asset.costCentre !== filters.costCentre) return false;

      // 7. Asset System filter
      if (filters.assetSystem && asset.assetSystem !== filters.assetSystem) return false;

      // 8. SFG20 Discipline / Schedule Code filter
      if (filters.sfg20Code) {
        const itemCode = asset.sfg20Code || getSFG20Code(asset.assetSystem);
        if (itemCode !== filters.sfg20Code) return false;
      }

      // 9. Building filter
      if (filters.building) {
        if (filters.building.toUpperCase() === 'UNASSIGNED' || filters.building.toLowerCase() === 'unassigned assets') {
          if (!isUnassignedBuilding(asset.building)) return false;
        } else if (filters.building.toLowerCase() === 'london house') {
          const bLower = (asset.building || '').toLowerCase();
          if (bLower !== 'london house' && bLower !== 'london house kitchen') return false;
        } else if (asset.building !== filters.building) {
          return false;
        }
      }

      // 10. Location within building filter
      if (filters.location && filters.location.trim()) {
        const targetLoc = filters.location.trim().toLowerCase();
        if (targetLoc !== 'estate overheads' && targetLoc !== 'estate overhead') {
          const assetLoc = (asset.location || '').trim().toLowerCase();
          const assetBldg = (asset.building || '').trim().toLowerCase();
          if (targetLoc === 'london house kitchen') {
            if (!assetLoc.includes('kitchen') && assetBldg !== 'london house kitchen') return false;
          } else if (assetLoc !== targetLoc) {
            return false;
          }
        }
      }

      // 11. PPM Due Status filter
      if (filters.ppmDueStatus !== 'all') {
        if (filters.ppmDueStatus === 'overdue') {
          if (!asset.nextDueDate || asset.nextDueDate >= today) return false;
        } else if (filters.ppmDueStatus === 'due_30_days') {
          if (!asset.nextDueDate || asset.nextDueDate < today || asset.nextDueDate > in30Days) return false;
        } else if (filters.ppmDueStatus === 'scheduled') {
          if (!asset.nextDueDate) return false;
        } else if (filters.ppmDueStatus === 'unscheduled') {
          if (asset.nextDueDate) return false;
        }
      }

      // 12. Assigned Contractor / Supplier filter
      if (filters.assignedContractor) {
        const assigned = (asset.assignedTo || '').trim().toLowerCase();
        if (filters.assignedContractor === '__unassigned__') {
          if (assigned !== '' && assigned !== 'unassigned') return false;
        } else if (!doesAssetMatchContractor(asset.assignedTo, filters.assignedContractor)) {
          return false;
        }
      }

      // 13. Search query filter (evaluated last to avoid expensive string allocations for rejected items)
      if (q) {
        const sfgMeaning = getSFG20Meaning(asset.sfg20Code || asset.assetSystem).toLowerCase();
        const matchSearch =
          asset.assetCode.toLowerCase().includes(q) ||
          asset.assetDescription.toLowerCase().includes(q) ||
          asset.building.toLowerCase().includes(q) ||
          asset.location.toLowerCase().includes(q) ||
          asset.assetSystem.toLowerCase().includes(q) ||
          (asset.sfg20Code && asset.sfg20Code.toLowerCase().includes(q)) ||
          sfgMeaning.includes(q) ||
          asset.assetGroup.toLowerCase().includes(q) ||
          (asset.assignedTo && asset.assignedTo.toLowerCase().includes(q)) ||
          (asset.maintenanceNotes && asset.maintenanceNotes.toLowerCase().includes(q)) ||
          (asset.clocOwner && asset.clocOwner.toLowerCase().includes(q));
        if (!matchSearch) return false;
      }

      return true;
    });
  }, [assets, filters]);

  // Selection handlers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    const selectedSet = new Set(selectedIds);
    const filteredIdList = filteredAssets.map((a) => a.id);
    const allSelected = filteredIdList.length > 0 && filteredIdList.every((id) => selectedSet.has(id));
    if (allSelected) {
      const filteredSet = new Set(filteredIdList);
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      for (const id of filteredIdList) {
        selectedSet.add(id);
      }
      setSelectedIds(Array.from(selectedSet));
    }
  };

  // Create new asset upon confirmation
  const handleCreateAsset = (newAsset: AssetItem, options?: { openQR?: boolean; addAnother?: boolean }) => {
    if (!requireAuth('register new equipment')) return;
    clearPurgedSentinel();
    const sanitizedAsset: AssetItem = {
      ...newAsset,
      assetSystem: toNaturalLanguageSystem(newAsset.assetSystem),
      updatedAt: new Date().toISOString(),
    };

    // 1. Immediately merge the object into the main asset state
    setAssets((prev) => [sanitizedAsset, ...prev]);

    // 2. Synchronously write to database / local storage
    saveAssetsToStorage([sanitizedAsset, ...assets]);
    setLastSaved(new Date());
    setSaveStatus('saved');

    // Cloud DB write-through
    if (user) {
      saveAssetToCloud(sanitizedAsset, currentIdentity).catch((err) => {
        console.error('Cloud save new asset error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    // 3. Refresh the UI to display the newly created item immediately:
    // Switch to table view so the newly created asset is in the primary register
    setActiveView('table');

    // Reset filters to default state so active criteria doesn't hide the new item
    setFilters(INITIAL_FILTERS);

    // Select the newly created asset so it is highlighted in the register table
    setSelectedIds([sanitizedAsset.id]);

    // Track for table row pulse/glow, top pin, and auto-scroll
    setNewlyCreatedAssetId(sanitizedAsset.id);

    // Display top success confirmation banner
    setCreatedSuccessNotice({ asset: sanitizedAsset });

    // Close creation modal unless "Create & Add Another" was selected
    if (!options?.addAnother) {
      setIsNewAssetOpen(false);
    }

    // If QR tag was requested, open the sticker sheet
    if (options?.openQR) {
      setQrStickerAssets([sanitizedAsset]);
    }

    // Auto-clear highlight pulse after 12 seconds
    setTimeout(() => {
      setNewlyCreatedAssetId((current) => (current === sanitizedAsset.id ? null : current));
    }, 12000);

    // Record in live session audit trail
    const logged = recordSessionChange(
      'create',
      `Asset ${sanitizedAsset.assetCode} Registered`,
      `${sanitizedAsset.assetDescription} • ${sanitizedAsset.building} (${sanitizedAsset.location}) • SFG20 ${sanitizedAsset.sfg20Tier}`,
      { assetCode: sanitizedAsset.assetCode, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Handle Confirm Clone
  const handleConfirmClone = (clonedAssets: AssetItem[]) => {
    if (clonedAssets.length === 0) return;
    if (!requireAuth('clone equipment records')) return;

    // Merge into main asset state/database immediately (prepended so they are immediately visible at the top)
    setAssets((prev) => [...clonedAssets, ...prev]);

    // Select the newly cloned assets so they are immediately highlighted in the table
    setSelectedIds(clonedAssets.map((a) => a.id));

    // Close the clone modal
    setAssetsToClone(null);

    // If editing modal was open, close it
    setEditingAsset(null);

    // Set feedback toast/banner notice
    setCloneSuccessNotice({
      count: clonedAssets.length,
      firstCode: clonedAssets[0].assetCode,
    });

    // Auto dismiss notice after 7 seconds
    setTimeout(() => {
      setCloneSuccessNotice(null);
    }, 7000);

    // Record in live session audit trail
    const logged = recordSessionChange(
      'clone',
      `Cloned ${clonedAssets.length} ${clonedAssets.length === 1 ? 'Asset' : 'Assets'}`,
      `Created duplicates: ${clonedAssets.map((a) => a.assetCode).join(', ')}`,
      { count: clonedAssets.length, assetCode: clonedAssets[0].assetCode, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);

    // Cloud DB write-through
    if (user) {
      seedAssetsToCloud(clonedAssets, currentIdentity).catch((err) => {
        console.error('Cloud clone seed error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }
  };

  // Save / Update asset
  const handleSaveAsset = (updatedAsset: AssetItem) => {
    if (!requireAuth('save asset changes')) return;
    const sanitizedAsset: AssetItem = {
      ...updatedAsset,
      assetSystem: toNaturalLanguageSystem(updatedAsset.assetSystem),
      updatedAt: new Date().toISOString(),
    };
    setAssets((prev) => {
      const exists = prev.some((a) => a.id === sanitizedAsset.id);
      if (exists) {
        return prev.map((a) => (a.id === sanitizedAsset.id ? sanitizedAsset : a));
      }
      return [sanitizedAsset, ...prev];
    });

    // Cloud DB write-through
    if (user) {
      saveAssetToCloud(sanitizedAsset, currentIdentity).catch((err) => {
        console.error('Cloud save asset error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    // Record in live session audit trail
    const logged = recordSessionChange(
      'update',
      `Asset ${sanitizedAsset.assetCode} Updated`,
      `PPM: ${sanitizedAsset.ppmFrequency} • ${sanitizedAsset.assignedTo || 'Unassigned'} • Tier: ${sanitizedAsset.sfg20Tier}`,
      { assetCode: sanitizedAsset.assetCode, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Delete single asset
  const handleDeleteAsset = (id: string) => {
    if (!requireAuth('delete asset records')) return;
    const target = assets.find((a) => a.id === id);
    setAssets((prev) => prev.filter((a) => a.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));

    // Cloud DB write-through
    if (user) {
      deleteAssetFromCloud(id).catch((err) => {
        console.error('Cloud delete asset error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    const logged = recordSessionChange(
      'delete',
      `Asset ${target?.assetCode || id} Deleted`,
      `Removed "${target?.assetDescription || 'equipment'}" from active register`,
      { assetCode: target?.assetCode, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Quick update PPM
  const handleQuickUpdatePPM = (id: string, frequency: PPMFrequency, nextDue: string) => {
    if (!requireAuth('update maintenance intervals')) return;
    const target = assets.find((a) => a.id === id);
    setAssets((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, ppmFrequency: frequency, nextDueDate: nextDue, updatedAt: new Date().toISOString() }
          : a
      )
    );

    // Cloud DB write-through
    if (user && target) {
      saveAssetToCloud({
        ...target,
        ppmFrequency: frequency,
        nextDueDate: nextDue,
        updatedAt: new Date().toISOString(),
      }, currentIdentity).catch((err) => {
        console.error('Cloud quick update PPM error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    const logged = recordSessionChange(
      'update',
      `PPM Interval Updated: ${target?.assetCode || id}`,
      `Changed frequency to ${frequency} • Next inspection due: ${nextDue}`,
      { assetCode: target?.assetCode, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Batch update
  const handleApplyBatch = (updates: {
    ppmFrequency?: PPMFrequency | string;
    nextDueDate?: string;
    assignedTo?: string;
    sfg20Tier?: SFG20Tier;
    sfg20Code?: string;
    bsriaRisk?: BSRIARisk;
    assetStatus?: AssetStatus;
    building?: string;
    assetSystem?: string;
    permitRequired?: string;
  }) => {
    if (selectedIds.length === 0) return;
    if (!requireAuth('apply batch modifications')) return;
    const batchCount = selectedIds.length;
    const scores: Record<BSRIARisk, number> = { Critical: 5, High: 4, Medium: 3, Low: 1 };
    const updatedAssetsList = assets.map((a) => {
      if (!selectedIds.includes(a.id)) return a;
      
      let targetFreq = a.ppmFrequency;
      if (updates.ppmFrequency) {
        if (updates.ppmFrequency === '__auto_sfg20__') {
          targetFreq = inferSFG20Frequency(
            a.assetDescription,
            updates.assetSystem || a.assetSystem,
            a.assetGroup,
            updates.sfg20Code || a.sfg20Code,
            updates.sfg20Tier || a.sfg20Tier
          );
        } else {
          targetFreq = updates.ppmFrequency as PPMFrequency;
        }
      }

      return {
        ...a,
        ppmFrequency: targetFreq,
        ...(updates.nextDueDate !== undefined ? { nextDueDate: updates.nextDueDate } : {}),
        ...(updates.assignedTo !== undefined ? { assignedTo: updates.assignedTo } : {}),
        ...(updates.sfg20Tier ? { sfg20Tier: updates.sfg20Tier } : {}),
        ...(updates.sfg20Code ? { sfg20Code: updates.sfg20Code } : {}),
        ...(updates.bsriaRisk ? { bsriaRisk: updates.bsriaRisk, bsriaScore: scores[updates.bsriaRisk] } : {}),
        ...(updates.assetStatus ? { assetStatus: updates.assetStatus } : {}),
        ...(updates.building ? { building: updates.building } : {}),
        ...(updates.assetSystem ? { assetSystem: toNaturalLanguageSystem(updates.assetSystem) } : {}),
        ...(updates.permitRequired ? { permitRequired: updates.permitRequired } : {}),
        updatedAt: new Date().toISOString(),
      };
    });

    const changedItems = updatedAssetsList.filter((a) => selectedIds.includes(a.id));
    setAssets(updatedAssetsList);
    setSelectedIds([]);

    if (user && changedItems.length > 0) {
      seedAssetsToCloud(changedItems, currentIdentity).catch((err) => {
        console.error('Cloud batch edit error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    const changedParts: string[] = [];
    if (updates.assetStatus) changedParts.push(`Status: ${updates.assetStatus}`);
    if (updates.building) changedParts.push(`Building: ${updates.building}`);
    if (updates.assetSystem) changedParts.push(`System: ${updates.assetSystem}`);
    if (updates.sfg20Tier) changedParts.push(`Tier: ${updates.sfg20Tier}`);
    if (updates.ppmFrequency) changedParts.push(`PPM: ${updates.ppmFrequency}`);
    if (updates.bsriaRisk) changedParts.push(`BSRIA: ${updates.bsriaRisk}`);
    if (updates.assignedTo !== undefined) changedParts.push(`Assigned: ${updates.assignedTo || 'Unassigned'}`);
    if (updates.nextDueDate !== undefined) changedParts.push(`Due: ${updates.nextDueDate || 'Cleared'}`);

    const logged = recordSessionChange(
      'batch_edit',
      `Batch Edit Applied (${batchCount} Assets)`,
      changedParts.length > 0
        ? `Updated ${changedParts.join(' • ')} across ${batchCount} selected equipment assets`
        : `Updated properties across ${batchCount} selected equipment assets`,
      { count: batchCount, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Auto assign SFG20 standard PPM frequencies to specific or selected assets
  const handleAutoAssignSFG20 = (idsToUpdate: string[]) => {
    if (idsToUpdate.length === 0) return;
    if (!requireAuth('align SFG20 maintenance schedules')) return;
    const updatedList = assets.map((a) => {
      if (!idsToUpdate.includes(a.id)) return a;
      const sfgFreq = inferSFG20Frequency(a.assetDescription, a.assetSystem, a.assetGroup, a.sfg20Code, a.sfg20Tier);
      return {
        ...a,
        ppmFrequency: sfgFreq,
        updatedAt: new Date().toISOString(),
      };
    });

    setAssets(updatedList);
    setSelectedIds([]);

    if (user) {
      const changed = updatedList.filter((a) => idsToUpdate.includes(a.id));
      seedAssetsToCloud(changed, currentIdentity).catch((err) =>
        console.error('Cloud SFG20 sync error:', err)
      );
    }

    const logged = recordSessionChange(
      'sfg20_assign',
      `SFG20 Intervals Aligned (${idsToUpdate.length} Assets)`,
      `Synchronized maintenance intervals with SFG20 statutory benchmarks`,
      { count: idsToUpdate.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Ingestion from Excel
  const handleAssetsImported = (importedAssets: AssetItem[], isAppend: boolean) => {
    if (!requireAuth('import asset register spreadsheet')) return;
    // 1. Capture snapshot before import for one-click Undo
    const snapshotBeforeImport = [...assets];
    const contractorsBeforeImport = [...contractors];
    setUndoImportState({
      type: 'assets',
      previousAssets: snapshotBeforeImport,
      previousContractors: contractorsBeforeImport,
      label: 'Asset Register Import',
    });

    clearPurgedSentinel();
    const normalized = importedAssets.map((item) => ({
      ...item,
      id: sanitizeDocId(item.id),
      assetSystem: toNaturalLanguageSystem(item.assetSystem),
    }));
    const nextAssets = isAppend ? [...assets, ...normalized] : normalized;
    setAssets(nextAssets);
    saveAssetsToStorage(nextAssets);
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    setActiveView('table');

    if (user) {
      seedAssetsToCloud(nextAssets, currentIdentity).catch((err) => {
        console.error('Cloud assets import seed error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    const logged = recordSessionChange(
      'update',
      `Imported ${normalized.length} Assets from Excel`,
      `${isAppend ? 'Appended to' : 'Replaced'} active CAFM register`,
      { count: normalized.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
    setRestoreSuccessNotice({
      title: `Asset Register Ingested Successfully (${normalized.length} Assets)`,
      source: `Excel spreadsheet imported (${isAppend ? 'appended' : 'replaced'})`,
      assetsCount: nextAssets.length,
      contractorsCount: contractors.length,
      canUndo: true,
    });
  };

  // PPM Schedule Ingestion from Data Dropdown
  const handlePpmScheduleImported = (updatedAssets: AssetItem[], summary: ImportPpmSummary) => {
    if (!requireAuth('import PPM schedule spreadsheet')) return;
    // Capture snapshot for one-click Undo
    const snapshotBeforeImport = [...assets];
    const contractorsBeforeImport = [...contractors];
    setUndoImportState({
      type: 'ppm',
      previousAssets: snapshotBeforeImport,
      previousContractors: contractorsBeforeImport,
      label: 'PPM Schedule Import',
    });

    clearPurgedSentinel();
    setAssets(updatedAssets);
    saveAssetsToStorage(updatedAssets);

    if (user) {
      seedAssetsToCloud(updatedAssets, currentIdentity).catch((err) => {
        console.error('Cloud PPM schedule sync error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    const details =
      summary.overriddenCount > 0
        ? `Updated schedule parameters for ${summary.overriddenCount} matched assets (frequency, next service date, status, contractor)`
        : `Preserved existing schedules; updated ${summary.preservedCount} assets`;

    const logged = recordSessionChange(
      'update',
      `Imported PPM Schedule: ${summary.fileName}`,
      `${details}${summary.createdCount > 0 ? ` • Added ${summary.createdCount} new assets` : ''}`,
      { count: summary.totalRows, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);

    setPpmImportSuccessNotice({
      fileName: summary.fileName,
      totalRows: summary.totalRows,
      matchedCount: summary.matchedCount,
      updatedCount: summary.overriddenCount + summary.preservedCount,
      createdCount: summary.createdCount,
    });
  };

  // Undo Recent Import Operation
  const handleUndoImport = async () => {
    if (!undoImportState) return;
    if (!requireAuth('undo data import')) return;

    const { type, previousAssets, previousContractors, label } = undoImportState;

    if (type === 'assets' || type === 'ppm') {
      clearPurgedSentinel();
      setAssets(previousAssets);
      saveAssetsToStorage(previousAssets);
      setSelectedIds([]);

      if (user) {
        if (previousAssets.length > 0) {
          seedAssetsToCloud(previousAssets, currentIdentity).catch((err) =>
            console.error('Cloud revert assets error:', err)
          );
        } else {
          // If register was completely empty prior to import
          purgeAllCloudData().catch((err) =>
            console.error('Cloud purge after undo error:', err)
          );
        }
      }

      const logged = recordSessionChange(
        'reset',
        `Undid ${label}`,
        `Reverted register to pre-import state (${previousAssets.length} assets)`,
        { userName: currentIdentity }
      );
      setSessionChanges((prev) => [logged, ...prev]);

      setRestoreSuccessNotice({
        title: 'Import Undone Successfully',
        source: `Reverted to pre-import state (${previousAssets.length} assets)`,
        assetsCount: previousAssets.length,
        contractorsCount: contractors.length,
        canUndo: false,
      });
      setPpmImportSuccessNotice(null);
    } else if (type === 'contractors') {
      clearPurgedSentinel();
      setContractors(previousContractors);
      saveContractorsToStorage(previousContractors);

      if (user && previousContractors.length > 0) {
        seedContractorsToCloud(previousContractors, currentIdentity).catch((err) =>
          console.error('Cloud revert contractors error:', err)
        );
      }

      const logged = recordSessionChange(
        'reset',
        `Undid ${label}`,
        `Reverted contractor directory to pre-import state (${previousContractors.length} vendors)`,
        { userName: currentIdentity }
      );
      setSessionChanges((prev) => [logged, ...prev]);

      setContractorImportNotice(null);
      setRestoreSuccessNotice({
        title: 'Contractor Import Undone',
        source: `Reverted directory to pre-import state (${previousContractors.length} vendors)`,
        assetsCount: assets.length,
        contractorsCount: previousContractors.length,
        canUndo: false,
      });
    }

    setUndoImportState(null);
  };

  // Delete / Clear Existing PPM Schedule
  const handleDeletePpmSchedule = async (options: { scope: 'all' | 'filtered' | 'selected'; resetFrequency: boolean }) => {
    if (!requireAuth('clear PPM maintenance schedule')) return;
    let targetAssets: AssetItem[];
    if (options.scope === 'selected' && selectedIds.length > 0) {
      const selSet = new Set(selectedIds);
      targetAssets = assets.filter((a) => selSet.has(a.id));
    } else if (options.scope === 'filtered') {
      targetAssets = filteredAssets.filter((a) => !a.isVirtualParent);
    } else {
      targetAssets = assets.filter((a) => !a.isVirtualParent);
    }

    const targetIdSet = new Set(targetAssets.map((a) => a.id));
    const nowIso = new Date().toISOString();

    const updatedAssets = assets.map((a) => {
      if (!targetIdSet.has(a.id)) return a;
      return {
        ...a,
        nextDueDate: '',
        ppmFrequency: options.resetFrequency ? ('None' as PPMFrequency) : a.ppmFrequency,
        updatedAt: nowIso,
      };
    });

    setAssets(updatedAssets);
    saveAssetsToStorage(updatedAssets);

    // Sync to Cloud Firestore if user is authenticated
    if (user) {
      try {
        await seedAssetsToCloud(updatedAssets, currentIdentity);
      } catch (err) {
        console.warn('Failed to sync deleted PPM schedule to Cloud Firestore:', err);
      }
    }

    // Log in Session Changelog
    const logged = recordSessionChange(
      'delete',
      `Deleted Existing PPM Schedule (${targetAssets.length} Assets)`,
      `Cleared next service dates across ${targetAssets.length} assets (${options.scope} scope${options.resetFrequency ? ', frequencies reset to None' : ''})`,
      { count: targetAssets.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);

    setPpmDeleteSuccessNotice({
      count: targetAssets.length,
      scope: options.scope,
      resetFrequency: options.resetFrequency,
    });

    setIsDeletePpmScheduleModalOpen(false);
  };

  // Export to Excel
  const handleExport = () => {
    exportToExcel(
      filteredAssets.length > 0 ? filteredAssets : assets,
      `Goodenough_College_PPM_Register_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  // Export PPM Compliance Schedule Workbook & 52-Week Matrix (.xlsx)
  const handleExportPpmSchedule = () => {
    const targetAssets = filteredAssets.length > 0 ? filteredAssets : assets;
    exportPpmScheduleToExcel(
      targetAssets,
      `Goodenough_College_PPM_Compliance_Schedule_${new Date().toISOString().split('T')[0]}.xlsx`
    );
    const logged = recordSessionChange(
      'export',
      'Exported PPM Compliance Schedule & 52-Week Matrix',
      `Generated 52-week compliance schedule workbook for ${targetAssets.length} assets`,
      { count: targetAssets.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Export to CSV
  const handleExportCsv = () => {
    exportToCsv(
      filteredAssets.length > 0 ? filteredAssets : assets,
      `Goodenough_College_PPM_Register_${new Date().toISOString().split('T')[0]}.csv`
    );
  };

  // Export to PDF Compliance Audit Report
  const handleExportPdf = () => {
    const targetAssets = filteredAssets.length > 0 ? filteredAssets : assets;
    const filterClauses: string[] = [];
    if (filters.building) filterClauses.push(`Building: ${filters.building}`);
    if (filters.assetSystem) filterClauses.push(`System: ${filters.assetSystem}`);
    if (filters.sfg20Code) filterClauses.push(`SFG20 Code: ${filters.sfg20Code}`);
    if (filters.sfg20Tier) filterClauses.push(`SFG20 Tier: ${filters.sfg20Tier}`);
    if (filters.bsriaRisk) filterClauses.push(`BSRIA Risk: ${filters.bsriaRisk}`);
    if (filters.ppmDueStatus && filters.ppmDueStatus !== 'all') filterClauses.push(`Due Status: ${filters.ppmDueStatus}`);
    if (filters.assetGroupFilter && filters.assetGroupFilter !== 'all') filterClauses.push(`Scope: ${filters.assetGroupFilter}`);
    if (filters.searchQuery) filterClauses.push(`Query: "${filters.searchQuery}"`);

    const filterSummary = filterClauses.length > 0
      ? `Filters: ${filterClauses.join(' • ')} (${targetAssets.length} records matching)`
      : `Master Scope: All ${targetAssets.length} Registered CAFM Assets`;

    generateAssetListPdf(targetAssets, filterSummary);
  };

  // Reset to default sample
  const handleOpenReset = () => {
    setIsResetConfirmOpen(true);
  };

  const handleConfirmReset = () => {
    if (!requireAuth('reset register database')) return;
    clearPurgedSentinel();
    const def = resetAssetsToDefault();
    const defContractors = resetContractorsToDefault();
    setAssets(def);
    setContractors(defContractors);
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    setIsResetConfirmOpen(false);

    if (user) {
      seedAssetsToCloud(def, currentIdentity).catch((err) =>
        console.error('Cloud reset seed error:', err)
      );
      seedContractorsToCloud(defContractors, currentIdentity).catch((err) =>
        console.error('Cloud reset contractors seed error:', err)
      );
    }

    const logged = recordSessionChange(
      'reset',
      'Register Reset to Baseline Default',
      'Restored Concept Feb 2026 default dataset and default operational parameters',
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
    setRestoreSuccessNotice({
      title: 'Register Reset to Factory Baseline',
      source: 'Concept Feb 2026 Baseline Template',
      assetsCount: def.length,
      contractorsCount: defContractors.length,
    });
  };

  // Batch delete assets
  const handleConfirmBatchDelete = () => {
    if (selectedIds.length === 0) return;
    if (!requireAuth('batch delete assets')) return;
    const count = selectedIds.length;
    const idsToDelete = [...selectedIds];
    setAssets((prev) => prev.filter((a) => !idsToDelete.includes(a.id)));
    setSelectedIds([]);
    setIsBatchDeleteConfirmOpen(false);

    if (user) {
      idsToDelete.forEach((id) => {
        deleteAssetFromCloud(id).catch((err) =>
          console.error('Cloud batch delete error:', err)
        );
      });
    }

    const logged = recordSessionChange(
      'delete',
      `Batch Deleted ${count} Assets`,
      `Removed ${count} selected records from the estates database`,
      { count, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Contractor Management Handlers
  const handleSaveContractor = (contractor: ContractorSupplier) => {
    if (!requireAuth('save contractor details')) return;
    setContractors((prev) => {
      const exists = prev.some((c) => c.id === contractor.id);
      const updated = exists
        ? prev.map((c) => (c.id === contractor.id ? contractor : c))
        : [contractor, ...prev];
      saveContractorsToStorage(updated);
      return updated;
    });

    if (user) {
      saveContractorToCloud(contractor, currentIdentity).catch((err) =>
        console.error('Cloud save contractor error:', err)
      );
    }

    setIsContractorModalOpen(false);
    setContractorToEdit(null);

    const logged = recordSessionChange(
      'update',
      `Contractor Saved: ${contractor.companyName}`,
      `Trade: ${contractor.tradeCategory} • Status: ${contractor.status} • Emergency: ${contractor.emergencyPhone}`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleContractorStatusChange = (id: string, newStatus: ContractorStatus) => {
    if (!requireAuth('update contractor status')) return;
    setContractors((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, status: newStatus, updatedAt: new Date().toISOString() } : c));
      saveContractorsToStorage(updated);
      return updated;
    });

    const target = contractors.find((c) => c.id === id);
    if (user && target) {
      saveContractorToCloud({ ...target, status: newStatus, updatedAt: new Date().toISOString() }, currentIdentity).catch((err) =>
        console.error('Cloud contractor status error:', err)
      );
    }

    const logged = recordSessionChange(
      'update',
      `Contractor Status Changed: ${target?.companyName || id}`,
      `Status updated to "${newStatus}"`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleConfirmDeleteContractor = (contractorId?: string) => {
    if (!requireAuth('remove contractor from directory')) return;
    const target = deletingContractor || (contractorId ? contractors.find((c) => c.id === contractorId) : null);
    if (!target) return;
    setContractors((prev) => {
      const updated = prev.filter((c) => c.id !== target.id);
      saveContractorsToStorage(updated);
      return updated;
    });
    setDeletingContractor(null);

    if (user) {
      deleteContractorFromCloud(target.id).catch((err) =>
        console.error('Cloud delete contractor error:', err)
      );
    }

    const logged = recordSessionChange(
      'delete',
      `Contractor Removed: ${target.companyName}`,
      `Trade: ${target.tradeCategory} • Account: ${target.accountNumber}`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const deletingContractorLinkedAssetsCount = useMemo(() => {
    if (!deletingContractor) return 0;
    return assets.filter((a) => doesAssetMatchContractor(a.assignedTo, deletingContractor.companyName)).length;
  }, [deletingContractor, assets]);

  const handleContractorsImported = (
    importedList: ContractorSupplier[],
    mode: 'merge' | 'append' | 'replace'
  ) => {
    if (!requireAuth('import contractor directory')) return;
    // Capture snapshot for one-click Undo
    const snapshotBeforeImport = [...contractors];
    setUndoImportState({
      type: 'contractors',
      previousAssets: [...assets],
      previousContractors: snapshotBeforeImport,
      label: 'Contractor Directory Import',
    });

    clearPurgedSentinel();
    const resultCount = importedList.length;
    let desc = '';
    let finalList: ContractorSupplier[] = [];

    if (mode === 'replace') {
      finalList = importedList;
      setContractors(importedList);
      saveContractorsToStorage(importedList);
      desc = `Replaced existing directory with ${resultCount} imported vendors`;
    } else if (mode === 'append') {
      finalList = [...importedList, ...contractors];
      setContractors(finalList);
      saveContractorsToStorage(finalList);
      desc = `Appended ${resultCount} new vendors to existing contractor register`;
    } else {
      // 'merge' mode: match by account number or company name
      const existingMap = new Map<string, ContractorSupplier>();
      contractors.forEach((c) => {
        existingMap.set(c.companyName.trim().toLowerCase(), c);
        if (c.accountNumber && c.accountNumber.trim()) {
          existingMap.set(c.accountNumber.trim().toLowerCase(), c);
        }
      });

      const updatedList = [...contractors];
      let updatedCount = 0;
      let newCount = 0;

      importedList.forEach((incoming) => {
        const compKey = incoming.companyName.trim().toLowerCase();
        const accKey = incoming.accountNumber.trim().toLowerCase();
        const existing = (accKey ? existingMap.get(accKey) : undefined) || existingMap.get(compKey);

        if (existing) {
          const idx = updatedList.findIndex((c) => c.id === existing.id);
          if (idx !== -1) {
            updatedList[idx] = {
              ...existing,
              ...incoming,
              id: existing.id,
              updatedAt: new Date().toISOString(),
            };
            updatedCount++;
          }
        } else {
          updatedList.unshift(incoming);
          existingMap.set(compKey, incoming);
          if (incoming.accountNumber) existingMap.set(accKey, incoming);
          newCount++;
        }
      });

      finalList = updatedList;
      setContractors(updatedList);
      saveContractorsToStorage(updatedList);
      desc = `Merged ${resultCount} vendors (${updatedCount} updated, ${newCount} newly added)`;
    }

    if (user && finalList.length > 0) {
      seedContractorsToCloud(finalList, currentIdentity).catch((err) =>
        console.error('Cloud seed contractors error:', err)
      );
    }

    setContractorImportNotice({ count: resultCount, mode });

    const logged = recordSessionChange(
      'update',
      `Imported ${resultCount} Contractors & Suppliers`,
      desc,
      { count: resultCount, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleViewContractorAssets = (companyName: string) => {
    const hasVirtualParentsForContractor = assets.some(
      (a) => a.isVirtualParent && doesAssetMatchContractor(a.assignedTo, companyName)
    );
    setFilters({
      ...INITIAL_FILTERS,
      assetGroupFilter: hasVirtualParentsForContractor ? 'all' : 'physical_only',
      assignedContractor: companyName,
    });
    setActiveView('table');
  };

  // Callouts & Breakdown Defect Log Handlers
  const handleSaveCallout = (callout: CalloutRecord) => {
    if (!requireAuth('save contractor callout record')) return;
    setCallouts((prev) => {
      const exists = prev.some((c) => c.id === callout.id);
      const updated = exists
        ? prev.map((c) => (c.id === callout.id ? callout : c))
        : [callout, ...prev];
      saveCalloutsToStorage(updated);
      return updated;
    });

    if (user) {
      saveCalloutToCloud(callout, currentIdentity).catch((err) => {
        console.error('Cloud save callout error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    setIsNewCalloutOpen(false);
    setCalloutToUpdate(null);

    const logged = recordSessionChange(
      'update',
      `Callout ${callout.referenceNumber} ${callout.status === 'closed' ? 'Closed' : callout.status === 'ongoing' ? 'Ongoing Defect' : 'Dispatched'}`,
      `${callout.assetCode} • ${callout.contractorName} • ${callout.defectDescription}`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleDeleteCallout = (id: string) => {
    if (!requireAuth('delete callout record')) return;
    const target = callouts.find((c) => c.id === id);
    setCallouts((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      saveCalloutsToStorage(updated);
      return updated;
    });

    if (viewingCalloutDetail?.id === id) {
      setViewingCalloutDetail(null);
    }
    if (calloutToUpdate?.id === id) {
      setCalloutToUpdate(null);
    }

    if (user) {
      deleteCalloutFromCloud(id).catch((err) => {
        console.error('Cloud delete callout error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    if (target) {
      const logged = recordSessionChange(
        'delete',
        `Callout ${target.referenceNumber} Deleted`,
        `Removed callout for ${target.assetCode} (${target.contractorName})`,
        { userName: currentIdentity }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    }
  };

  const handleResetCalloutsToSample = () => {
    clearPurgedSentinel();
    setCallouts(INITIAL_GOODENOUGH_CALLOUTS);
    saveCalloutsToStorage(INITIAL_GOODENOUGH_CALLOUTS);
    if (user) {
      seedCalloutsToCloud(INITIAL_GOODENOUGH_CALLOUTS, currentIdentity).catch((err) => {
        console.warn('Reset callouts to cloud error:', err);
      });
    }
    const logged = recordSessionChange(
      'reset',
      `Restored 75 Sample Callouts`,
      `Reset callouts log to standard 75 reactive maintenance records across all 12 months of 2026`,
      { count: 75, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleOpenNewCalloutForAsset = (assetId: string) => {
    setPreselectedAssetIdForCallout(assetId);
    setIsNewCalloutOpen(true);
  };

  // Private Per-User Personal Job Tracker Handlers (strictly excluded from shared Change Log)
  const handleOpenNewPersonalJob = (stage: PersonalJobStage = 'aware') => {
    if (!requireAuth('add a personal job')) return;
    setPersonalJobToEdit(null);
    setPersonalJobDefaultStage(stage);
    setIsPersonalJobModalOpen(true);
  };

  const handleOpenEditPersonalJob = (job: PersonalJob) => {
    if (!requireAuth('edit your personal job')) return;
    setPersonalJobToEdit(job);
    setPersonalJobDefaultStage(job.stage);
    setIsPersonalJobModalOpen(true);
  };

  const handleSavePersonalJob = (jobData: {
    id?: string;
    title: string;
    stage: PersonalJobStage;
    priority: PersonalJobPriority;
    dueDate?: string;
    notes?: string;
    linkedAssetId?: string;
    linkedAssetCode?: string;
    linkedBuilding?: string;
  }) => {
    if (!user) return;
    const ownerUid = user.uid;
    const nowIso = new Date().toISOString();
    const existing = jobData.id ? personalJobs.find((j) => j.id === jobData.id) : undefined;

    const jobRecord: PersonalJob = {
      id: existing ? existing.id : sanitizeDocId(`JOB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      ownerUid,
      ownerName: currentUserDisplayName,
      title: jobData.title,
      stage: jobData.stage,
      priority: jobData.priority,
      dueDate: jobData.dueDate,
      notes: jobData.notes,
      linkedAssetId: jobData.linkedAssetId,
      linkedAssetCode: jobData.linkedAssetCode,
      linkedBuilding: jobData.linkedBuilding,
      createdAt: existing ? existing.createdAt : nowIso,
      updatedAt: nowIso,
      completedAt:
        jobData.stage === 'completed'
          ? existing?.stage === 'completed' && existing.completedAt
            ? existing.completedAt
            : nowIso
          : undefined,
    };

    setPersonalJobs((prev) => {
      const updated = existing
        ? prev.map((j) => (j.id === jobRecord.id ? jobRecord : j))
        : [jobRecord, ...prev];
      const sorted = sortPersonalJobs(updated);
      savePersonalJobsForUser(ownerUid, sorted);
      return sorted;
    });

    if (cloudSyncStatus !== 'quota_exceeded') {
      savePersonalJobToCloud(jobRecord, ownerUid).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud save personal job error:', err);
      });
    }
  };

  const handleMovePersonalJobStage = (jobId: string, nextStage: PersonalJobStage) => {
    if (!user) return;
    const ownerUid = user.uid;
    const target = personalJobs.find((j) => j.id === jobId && j.ownerUid === ownerUid);
    if (!target || target.stage === nextStage) return;

    const nowIso = new Date().toISOString();
    const updatedJob: PersonalJob = {
      ...target,
      stage: nextStage,
      updatedAt: nowIso,
      completedAt: nextStage === 'completed' ? nowIso : undefined,
    };

    setPersonalJobs((prev) => {
      const sorted = sortPersonalJobs(prev.map((j) => (j.id === jobId ? updatedJob : j)));
      savePersonalJobsForUser(ownerUid, sorted);
      return sorted;
    });

    if (cloudSyncStatus !== 'quota_exceeded') {
      savePersonalJobToCloud(updatedJob, ownerUid).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud move personal job stage error:', err);
      });
    }
  };

  const handleDeletePersonalJob = (jobId: string) => {
    if (!user) return;
    const ownerUid = user.uid;
    setPersonalJobs((prev) => {
      const updated = prev.filter((j) => j.id !== jobId);
      savePersonalJobsForUser(ownerUid, updated);
      return updated;
    });

    if (cloudSyncStatus !== 'quota_exceeded') {
      deletePersonalJobFromCloud(jobId).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud delete personal job error:', err);
      });
    }
  };

  const handleAddExamplePersonalJobs = () => {
    if (!requireAuth('add example personal jobs')) return;
    if (!user) return;
    const ownerUid = user.uid;
    markPersonalJobExamplesSeeded(ownerUid);

    const examples = generateRandomExamplePersonalJobs({
      ownerUid,
      ownerName: currentUserDisplayName,
      assets,
      perStageCount: 1,
      excludeTitles: personalJobs.map((j) => j.title),
    });

    setPersonalJobs((prev) => {
      const sorted = sortPersonalJobs([...examples, ...prev]);
      savePersonalJobsForUser(ownerUid, sorted);
      return sorted;
    });

    if (cloudSyncStatus !== 'quota_exceeded') {
      seedPersonalJobsToCloud(examples, ownerUid).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud seed example personal jobs error:', err);
      });
    }
  };

  const handleOpenPersonalJobLinkedAsset = (assetId: string) => {
    const matched = assets.find((a) => a.id === assetId);
    if (matched) {
      setViewingPassportAsset(matched);
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-slate-800 antialiased">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/favicon.ico"
            alt="Estates CAFM"
            className="w-12 h-12 rounded-2xl object-cover shadow-lg border border-slate-200 bg-white"
          />
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
            <span className="w-4 h-4 border-2 border-blue-200 border-t-blue-700 rounded-full animate-spin" />
            <span>Verifying Estates CAFM session...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <GoogleSignInPromptModal
        isOpen={true}
        isFullPage={true}
        onClose={() => {}}
        onSignIn={handleSignInWithGoogle}
        onSignInWithPin={handleSignInWithPin}
        onCreatePin={handleCreatePinWithUser}
        actionDescription="access the Estates CAFM portal"
        teamMembers={teamMembers}
        accessRevokedMessage={accessRevokedMessage}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased transition-colors duration-150">
      
      {/* Header */}
      <Header
        onOpenNewAsset={() => setIsNewAssetOpen(true)}
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenPpmScheduleImport={() => setIsPpmScheduleImportOpen(true)}
        onOpenContractorImport={() => setIsContractorImportModalOpen(true)}
        onExport={handleExport}
        onExportCsv={handleExportCsv}
        onExportPdf={handleExportPdf}
        onExportPpmSchedule={handleExportPpmSchedule}
        onOpenQRStickerSheet={() => setQrStickerAssets(filteredAssets.length > 0 ? filteredAssets : assets)}
        onReset={handleOpenReset}
        onOpenFrameworkGuide={() => setIsFrameworkGuideOpen(true)}
        onOpenUserGuide={() => setIsUserGuideOpen(true)}
        onOpenBatchEdit={() => setIsBatchOpen(true)}
        onCloneSelected={() => {
          const selected = assets.filter((a) => selectedIds.includes(a.id));
          if (selected.length > 0) setAssetsToClone(selected);
        }}
        selectedCount={selectedIds.length}
        activeView={activeView}
        setActiveView={setActiveView}
        lastSaved={lastSaved}
        saveStatus={saveStatus}
        contractorsCount={contractors.length}
        activeCalloutsCount={callouts.filter((c) => c.status === 'active').length}
        personalJobsOpenCount={personalJobs.filter((j) => j.stage !== 'completed').length}
        isAdmin={isAdmin}
        teamMembersCount={teamMembers.length}
        user={user}
        cloudSyncStatus={cloudSyncStatus}
        onOpenCloudSync={() => setIsCloudSyncModalOpen(true)}
        onSignIn={() => handleOpenSignInModal('sign in to your estates account')}
        onSignOut={handleSignOutUser}
        changeCount={sessionChanges.length}
        theme={theme}
        onThemeChange={setTheme}
        onRetryCloudSync={handleRetryCloudSync}
      />

      {/* Main Workspace - Modern Expansive CAFM Workspace */}
      <main className="flex-1 max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-5">

        {/* Quota Exceeded Friendly Banner */}
        {cloudSyncStatus === 'quota_exceeded' && (
          <QuotaExceededBanner onDismiss={() => setCloudErrorMessage(null)} />
        )}

        {activeView === 'contractors' ? (
          <>
            {/* Contractor Import Success Banner */}
            {contractorImportNotice && (
              <div
                id="contractor-import-success-notice"
                className="mb-4 bg-emerald-50 border-2 border-emerald-400 rounded-lg p-3.5 flex items-center justify-between gap-3 shadow-xs animate-fadeIn"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-full bg-emerald-600 text-white font-bold">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                      Contractor Directory Ingested Successfully
                    </p>
                    <p className="text-[11px] text-emerald-800 font-medium">
                      Processed {contractorImportNotice.count} contractor records ({contractorImportNotice.mode} mode). Live directory and local storage updated.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {undoImportState && undoImportState.type === 'contractors' && (
                    <button
                      type="button"
                      id="btn-undo-contractor-import"
                      onClick={handleUndoImport}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black tracking-wider text-emerald-950 bg-white hover:bg-emerald-100 border-2 border-emerald-400 rounded-lg shadow-2xs transition-all uppercase cursor-pointer"
                      title="Undo contractor directory import"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-800" />
                      <span>Undo</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setContractorImportNotice(null);
                      setUndoImportState(null);
                    }}
                    className="text-emerald-700 hover:text-emerald-900 p-1 rounded hover:bg-emerald-100 transition-colors cursor-pointer"
                    title="Dismiss notice"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <ContractorsView
              contractors={contractors}
              assets={assets}
              onOpenNewContractor={() => {
                setContractorToEdit(null);
                setIsContractorModalOpen(true);
              }}
              onOpenImportContractors={() => setIsContractorImportModalOpen(true)}
              onViewContractorDetails={(contractor) => setViewingContractorPassport(contractor)}
              onEditContractor={(contractor) => {
                setContractorToEdit(contractor);
                setIsContractorModalOpen(true);
              }}
              onDeleteContractor={(contractor) => setDeletingContractor(contractor)}
              onStatusChange={handleContractorStatusChange}
              onOpenEmergencyDirectory={() => setIsEmergencyDirectoryOpen(true)}
              onViewContractorAssets={handleViewContractorAssets}
            />
          </>
        ) : activeView === 'callouts' ? (
          <CalloutLogView
            callouts={callouts}
            onOpenNewCallout={() => {
              setPreselectedAssetIdForCallout(undefined);
              setIsNewCalloutOpen(true);
            }}
            onOpenUpdateModal={(c) => setCalloutToUpdate(c)}
            onOpenDetailModal={(c) => setViewingCalloutDetail(c)}
            onDeleteCallout={handleDeleteCallout}
            onResetSampleCallouts={handleResetCalloutsToSample}
            contractors={contractors}
            assets={assets}
            buildings={buildings}
          />
        ) : activeView === 'my-jobs' ? (
          <PersonalJobTrackerView
            jobs={personalJobs}
            assets={assets}
            currentUserDisplayName={currentUserDisplayName}
            onOpenNewJob={handleOpenNewPersonalJob}
            onOpenEditJob={handleOpenEditPersonalJob}
            onMoveJobStage={handleMovePersonalJobStage}
            onDeleteJob={handleDeletePersonalJob}
            onOpenLinkedAsset={handleOpenPersonalJobLinkedAsset}
            onAddExampleJobs={handleAddExamplePersonalJobs}
          />
        ) : activeView === 'changelog' ? (
          <ChangeLogView
            sessionChanges={sessionChanges}
            onClearLog={() => {
              if (!requireAuth('clear the shared Estates CAFM Change Log')) return;
              clearSessionChanges();
              setSessionChanges([]);
              clearChangeLogsFromCloud()
                .then(() => setCloudChangeLogsCount(0))
                .catch((err) => console.warn('Could not clear cloud change logs:', err));
            }}
            onViewAsset={(assetCode) => {
              const matched = assets.find((a) => a.assetCode.toLowerCase() === assetCode.toLowerCase());
              if (matched) {
                setViewingPassportAsset(matched);
              } else {
                setFilters({
                  ...INITIAL_FILTERS,
                  searchQuery: assetCode,
                });
                setActiveView('table');
              }
            }}
            currentUser={currentIdentity}
            teamMembers={teamMembers}
          />
        ) : activeView === 'users' && isAdmin ? (
          <UserManagementView
            currentUser={user}
            isAdmin={isAdmin}
            teamMembers={teamMembers}
            onAddUser={handleAddTeamMember}
            onRemoveUser={handleRemoveTeamMember}
            onRestoreDefaults={handleRestoreDefaultTeamMembers}
          />
        ) : (
          <>
            {/* Newly Created Asset Confirmation & Merge Banner */}
        {createdSuccessNotice && (
          <div 
            id="asset-created-success-banner"
            className="mb-5 bg-emerald-50/95 border-2 border-emerald-500 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg animate-fadeIn ring-1 ring-emerald-400/30"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 sm:p-3.5 rounded-xl bg-emerald-600 text-white font-bold shrink-0 mt-0.5 shadow-sm">
                <Check className="w-6 h-6 sm:w-7 sm:h-7 stroke-[3]" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-sm sm:text-base font-black text-emerald-950 uppercase tracking-wide">
                    Asset Registered &amp; Merged into CAFM Database
                  </span>
                  <span className="font-mono font-black text-sm sm:text-base text-emerald-950 bg-emerald-100 px-3 py-1 rounded-md border-2 border-emerald-300 shadow-2xs">
                    {createdSuccessNotice.asset.assetCode}
                  </span>
                </div>
                <p className="text-sm sm:text-base text-emerald-900 font-bold mt-1 leading-snug">
                  {createdSuccessNotice.asset.assetDescription} • {createdSuccessNotice.asset.building} ({createdSuccessNotice.asset.location})
                </p>
                <p className="text-xs sm:text-sm text-emerald-800 font-semibold mt-1 leading-relaxed">
                  Register refreshed: Active filters cleared and new record displayed &amp; highlighted at the top of the table below.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
              <button
                type="button"
                id="banner-btn-view-passport"
                onClick={() => setViewingPassportAsset(createdSuccessNotice.asset)}
                className="px-4 py-2.5 text-xs sm:text-sm font-black text-emerald-950 bg-emerald-100 hover:bg-emerald-200 rounded-lg border-2 border-emerald-300 uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
              >
                Passport
              </button>
              <button
                type="button"
                id="banner-btn-print-qr"
                onClick={() => setQrStickerAssets([createdSuccessNotice.asset])}
                className="px-4 py-2.5 text-xs sm:text-sm font-black text-white bg-blue-900 hover:bg-blue-800 rounded-lg uppercase tracking-wider transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Print QR</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedSuccessNotice(null)}
                className="text-emerald-700 hover:text-emerald-950 p-2 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer ml-1"
                title="Dismiss notice"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Cloned Notification Banner */}
        {cloneSuccessNotice && (
          <div 
            id="clone-success-alert"
            className="mb-5 bg-emerald-50/95 border-2 border-emerald-400 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-md animate-fadeIn"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-600 text-white font-bold shadow-2xs">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-black text-emerald-950 uppercase tracking-wide">
                  Cloned {cloneSuccessNotice.count} {cloneSuccessNotice.count === 1 ? 'Asset' : 'Assets'} Successfully
                </p>
                <p className="text-xs sm:text-sm text-emerald-800 font-semibold mt-0.5">
                  {cloneSuccessNotice.count === 1
                    ? `New record ${cloneSuccessNotice.firstCode} merged into the register and highlighted below.`
                    : `${cloneSuccessNotice.count} new records merged into the register and highlighted below.`}
                </p>
              </div>
            </div>

            <button
              onClick={() => setCloneSuccessNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 p-2 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
              title="Dismiss notice"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Database Restore Success Banner */}
        {restoreSuccessNotice && (
          <div 
            id="restore-success-alert"
            className="mb-5 bg-sky-50/95 border-2 border-sky-400 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md animate-fadeIn"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-sky-700 text-white font-bold shadow-2xs shrink-0">
                <CloudDownload className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-black text-sky-950 uppercase tracking-wide">
                  {restoreSuccessNotice.title}
                </p>
                <p className="text-xs sm:text-sm text-sky-900 font-semibold mt-0.5">
                  Source: <span className="font-mono font-bold text-sky-950">{restoreSuccessNotice.source}</span> &bull; {restoreSuccessNotice.assetsCount} Assets &bull; {restoreSuccessNotice.contractorsCount} Contractors
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              {restoreSuccessNotice.canUndo && undoImportState && (
                <button
                  type="button"
                  id="btn-undo-import"
                  onClick={handleUndoImport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-black tracking-wider text-sky-950 bg-white hover:bg-sky-100 border-2 border-sky-400 hover:border-sky-500 rounded-lg shadow-xs transition-all uppercase cursor-pointer"
                  title="Undo this import and revert to previous register state"
                >
                  <RotateCcw className="w-4 h-4 text-sky-800" />
                  <span>Undo</span>
                </button>
              )}

              <button
                type="button"
                id="btn-dismiss-restore-notice"
                onClick={() => {
                  setRestoreSuccessNotice(null);
                  setUndoImportState(null);
                }}
                className="text-sky-700 hover:text-sky-900 p-2 rounded-lg hover:bg-sky-100 transition-colors cursor-pointer"
                title="Dismiss notice"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* PPM Schedule Deletion Success Banner */}
        {ppmDeleteSuccessNotice && (
          <div 
            id="ppm-delete-success-alert"
            className="mb-5 bg-rose-50/95 border-2 border-rose-400 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-md animate-fadeIn"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-700 text-white font-bold shadow-2xs">
                <Trash2 className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-black text-rose-950 uppercase tracking-wide">
                  Existing PPM Schedule Cleared Successfully
                </p>
                <p className="text-xs sm:text-sm text-rose-900 font-semibold mt-0.5">
                  Cleared Next Service Dates for <span className="font-mono font-bold text-rose-950">{ppmDeleteSuccessNotice.count}</span> Assets ({ppmDeleteSuccessNotice.scope} scope{ppmDeleteSuccessNotice.resetFrequency ? ' • Frequencies reset to None' : ''}). Scheduled maintenance dates have been reset.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setActiveView('table');
                  setPpmDeleteSuccessNotice(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 rounded-lg shadow-2xs transition cursor-pointer"
              >
                <span>View Asset Register</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPpmDeleteSuccessNotice(null)}
                className="text-rose-700 hover:text-rose-900 p-2 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                title="Dismiss notice"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* PPM Schedule Import Success Banner */}
        {ppmImportSuccessNotice && (
          <div 
            id="ppm-import-success-alert"
            className="mb-5 bg-rose-50/95 border-2 border-rose-400 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-md animate-fadeIn"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-800 text-white font-bold shadow-2xs">
                <CalendarRange className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-black text-rose-950 uppercase tracking-wide">
                  PPM Schedule Ingested Successfully
                </p>
                <p className="text-xs sm:text-sm text-rose-900 font-semibold mt-0.5">
                  File: <span className="font-mono font-bold text-rose-950">{ppmImportSuccessNotice.fileName}</span> &bull; {ppmImportSuccessNotice.updatedCount} Schedules Updated &bull; {ppmImportSuccessNotice.matchedCount} Matched Assets{ppmImportSuccessNotice.createdCount > 0 ? ` &bull; ${ppmImportSuccessNotice.createdCount} New Assets Created` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {undoImportState && undoImportState.type === 'ppm' && (
                <button
                  type="button"
                  id="btn-undo-ppm-import"
                  onClick={handleUndoImport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black tracking-wider text-rose-950 bg-white hover:bg-rose-100 border-2 border-rose-400 rounded-lg shadow-2xs transition-all uppercase cursor-pointer"
                  title="Undo PPM schedule import"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-rose-800" />
                  <span>Undo</span>
                </button>
              )}
              <button
                onClick={() => {
                  setActiveView('table');
                  setPpmImportSuccessNotice(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 rounded-lg shadow-2xs transition cursor-pointer"
              >
                <span>View Asset Register</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  setPpmImportSuccessNotice(null);
                  setUndoImportState(null);
                }}
                className="text-rose-700 hover:text-rose-900 p-2 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                title="Dismiss notice"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
        
        {/* Overdue Compliance Alert Banner (>5 Overdue Assets) */}
        <OverdueAlertBanner
          overdueAssets={overdueAssets}
          onFilterOverdue={handleFilterOverdueFromBanner}
          onViewSchedule={handleViewScheduleFromBanner}
        />

        {/* View Switcher: Register Table vs Estate Compliance & Risk Intelligence */}
        {activeView === 'table' ? (
          <>
            {/* Filter Toolbar */}
            <FilterToolbar
              filters={filters}
              onFilterChange={(newFilters) => setFilters(newFilters)}
              onResetFilters={() => setFilters(INITIAL_FILTERS)}
              buildings={buildings}
              systems={systems}
              costCentres={costCentres}
              totalFiltered={filteredAssets.length}
              totalAssets={assets.length}
              unassignedCount={unassignedCount}
              onOpenNewAsset={() => setIsNewAssetOpen(true)}
              contractors={contractors}
              assets={assets}
            />

            {/* Interactive Data Table */}
            <AssetTable
              assets={filteredAssets}
              selectedIds={selectedIds}
              totalAssetsCount={assets.length}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onEditAsset={(asset) => setEditingAsset(asset)}
              onQuickUpdatePPM={handleQuickUpdatePPM}
              onDeleteAsset={handleDeleteAsset}
              onOpenBatchEdit={() => setIsBatchOpen(true)}
              onBatchDelete={() => setIsBatchDeleteConfirmOpen(true)}
              onClearSelection={() => setSelectedIds([])}
              onAutoAssignSFG20={handleAutoAssignSFG20}
              onOpenQRSticker={(asset) => setQrStickerAssets([asset])}
              onOpenBatchQRStickers={(batch) => setQrStickerAssets(batch)}
              onOpenPassport={(asset) => setViewingPassportAsset(asset)}
              onOpenNewAsset={() => setIsNewAssetOpen(true)}
              onOpenUpload={() => setIsUploadOpen(true)}
              onResetToDefault={handleConfirmReset}
              onCloneAssets={(assets) => setAssetsToClone(assets)}
              newlyCreatedAssetId={newlyCreatedAssetId}
              callouts={callouts}
              onOpenCalloutModal={(callout) => setViewingCalloutDetail(callout)}
            />
          </>
        ) : (
          <>
            <SummaryCards
              stats={summaryStats}
            assets={assets}
            buildings={buildings}
            currentSFGFilter={filters.sfg20Tier}
            onFilterSFG={(tier) => {
              setFilters((prev) => ({ ...prev, sfg20Tier: tier }));
              setActiveView('table');
            }}
            currentGroupFilter={filters.assetGroupFilter}
            onFilterGroup={(group) => {
              setFilters((prev) => ({ ...prev, assetGroupFilter: group }));
              setActiveView('table');
            }}
            currentDueFilter={filters.ppmDueStatus}
            onFilterDue={(due) => {
              setFilters((prev) => ({ ...prev, ppmDueStatus: due }));
              setActiveView('table');
            }}
            currentBuildingFilter={filters.building}
            currentBSRIAFilter={filters.bsriaRisk}
            onFilterBuilding={(building) => {
              setFilters((prev) => ({ ...prev, building }));
              setActiveView('table');
            }}
            onFilterBSRIA={(bsriaRisk) => {
              setFilters((prev) => ({ ...prev, bsriaRisk }));
              setActiveView('table');
            }}
            onFilterBuildingAndRisk={(building, bsriaRisk) => {
              setFilters((prev) => ({ ...prev, building, bsriaRisk }));
              setActiveView('table');
            }}
            activeView={activeView}
            onNavigateToRegister={() => setActiveView('table')}
          />
        </>
      )}
    </>
  )}

      </main>

      {/* Footer - Enterprise CAFM Alignment */}
      <footer className="bg-slate-900 text-white py-3.5 mt-auto text-xs font-medium border-t border-slate-800">
        <div className="max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-black text-white">Estates Department</span>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-blue-200 font-black">
            <span>SFG20 &amp; BSRIA ALIGNED</span>
            <span>•</span>
            <span
              id="footer-realtime-clock"
              className="inline-flex items-center gap-1.5 bg-blue-950/80 text-cyan-200 px-2 py-0.5 rounded border border-blue-700/60 font-mono font-bold tracking-normal shadow-xs"
              title="Current Local Real-Time Clock"
            >
              <Clock className="w-3 h-3 text-cyan-400 animate-pulse" />
              <span>{currentTime}</span>
            </span>
            <span>•</span>
            <span className="text-emerald-300">STORAGE SYNCED</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {/* Clone Asset Confirmation Modal */}
      {assetsToClone && assetsToClone.length > 0 && (
        <CloneAssetConfirmationModal
          isOpen={Boolean(assetsToClone)}
          onClose={() => setAssetsToClone(null)}
          assetsToClone={assetsToClone}
          existingAssetCodes={assets.map((a) => a.assetCode)}
          onConfirmClone={handleConfirmClone}
        />
      )}

      {/* New Asset Creation Window Modal */}
      <AssetCreationWindowModal
        isOpen={isNewAssetOpen}
        onClose={() => setIsNewAssetOpen(false)}
        onCreateAsset={handleCreateAsset}
        availableBuildings={buildings}
        availableSystems={systems}
        existingAssetCodes={assets.map((a) => a.assetCode)}
        existingAssets={assets}
      />

      {editingAsset && (
        <AssetEditWindowModal
          asset={editingAsset}
          isOpen={Boolean(editingAsset)}
          onClose={() => setEditingAsset(null)}
          onSave={handleSaveAsset}
          onDelete={handleDeleteAsset}
          availableBuildings={buildings}
          availableSystems={systems}
          contractors={contractors}
          existingAssets={assets}
          onOpenQRSticker={(asset) => setQrStickerAssets([asset])}
          onOpenPassport={(asset) => setViewingPassportAsset(asset)}
          onCloneAsset={(asset) => setAssetsToClone([asset])}
        />
      )}

      {/* Read-Only Asset Passport Modal (triggered via QR code scan or passport preview) */}
      {viewingPassportAsset && (
        <AssetPassportModal
          asset={viewingPassportAsset}
          isOpen={Boolean(viewingPassportAsset)}
          onClose={handleClosePassport}
          contractors={contractors}
          callouts={callouts}
          onOpenCalloutModal={(callout) => setViewingCalloutDetail(callout)}
          onLogNewCallout={(asset) => handleOpenNewCalloutForAsset(asset.id)}
          onOpenFullEditor={(asset) => {
            handleClosePassport();
            setEditingAsset(asset);
          }}
          onOpenStickerPrint={(asset) => {
            setQrStickerAssets([asset]);
          }}
          onOpenContractorPassport={(contractor) => {
            setViewingContractorPassport(contractor);
          }}
        />
      )}

      {/* QR Code Sticker Generation & Sheet Printing Modal */}
      {qrStickerAssets && qrStickerAssets.length > 0 && (
        <QRStickerModal
          assets={qrStickerAssets}
          isOpen={Boolean(qrStickerAssets)}
          onClose={() => setQrStickerAssets(null)}
          onViewPassport={(asset) => {
            setQrStickerAssets(null);
            setViewingPassportAsset(asset);
          }}
        />
      )}

      {isBatchOpen && (
        <BatchEditModal
          selectedCount={selectedIds.length}
          isOpen={isBatchOpen}
          onClose={() => setIsBatchOpen(false)}
          availableBuildings={buildings}
          availableSystems={systems}
          contractors={contractors}
          onApplyBatch={handleApplyBatch}
        />
      )}

      {isUploadOpen && (
        <FileUploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onAssetsImported={handleAssetsImported}
        />
      )}

      {isPpmScheduleImportOpen && (
        <ImportPpmScheduleModal
          isOpen={isPpmScheduleImportOpen}
          onClose={() => setIsPpmScheduleImportOpen(false)}
          existingAssets={assets}
          onImportComplete={handlePpmScheduleImported}
          onDeleteExistingSchedule={() => setIsDeletePpmScheduleModalOpen(true)}
        />
      )}

      {/* Delete Existing PPM Schedule Modal */}
      {isDeletePpmScheduleModalOpen && (
        <DeletePpmScheduleModal
          isOpen={isDeletePpmScheduleModalOpen}
          onClose={() => setIsDeletePpmScheduleModalOpen(false)}
          onConfirm={handleDeletePpmSchedule}
          totalAssetsCount={assets.filter((a) => !a.isVirtualParent).length}
          scheduledAssetsCount={assets.filter((a) => !a.isVirtualParent && a.nextDueDate && a.nextDueDate.trim() !== '' && a.nextDueDate !== 'Unscheduled').length}
          filteredAssetsCount={filteredAssets.filter((a) => !a.isVirtualParent).length}
          selectedAssetsCount={selectedIds.length}
          isFiltered={filteredAssets.length < assets.length}
        />
      )}

      {isFrameworkGuideOpen && (
        <FrameworkGuideModal
          isOpen={isFrameworkGuideOpen}
          onClose={() => setIsFrameworkGuideOpen(false)}
        />
      )}

      {isUserGuideOpen && (
        <UserGuideModal
          isOpen={isUserGuideOpen}
          onClose={() => setIsUserGuideOpen(false)}
        />
      )}

      {/* Batch Delete Confirmation Modal */}
      {isBatchDeleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn overscroll-contain">
          <div className="bg-white rounded-lg shadow-2xl border-2 border-slate-200 w-full max-w-md overflow-hidden animate-scaleUp">
            <div className="bg-red-700 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-white" />
                <h3 className="text-sm font-black uppercase tracking-wider">Batch Delete Confirmation</h3>
              </div>
              <button
                onClick={() => setIsBatchDeleteConfirmOpen(false)}
                className="text-red-100 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-800 font-bold leading-relaxed">
                Are you sure you want to permanently delete <strong className="text-red-700">{selectedIds.length} selected assets</strong>?
              </p>

              <div className="bg-red-50 border-2 border-red-200 rounded-lg p-3 text-xs text-red-900 font-medium">
                ⚠️ This will permanently remove all selected assets and their logged maintenance history from the CAFM register.
              </div>

              <div className="pt-3 border-t-2 border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsBatchDeleteConfirmOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border-2 border-slate-200 hover:border-slate-300 rounded-lg transition-colors uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-batch-delete"
                  onClick={handleConfirmBatchDelete}
                  className="px-4 py-2 text-xs font-black text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete {selectedIds.length} Assets</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Restore Cloud Backup & CAFM Register Modal with Warning & Online Backup Options */}
      <RestoreBackupModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onRestoreSnapshot={handleRestoreSnapshot}
        onRestoreLiveCloud={handleRestoreLiveCloud}
        onResetToDefault={handleConfirmReset}
        currentAssetsCount={assets.length}
        currentContractorsCount={contractors.length}
        cloudAssetsCount={cloudAssetsCount}
        cloudContractorsCount={cloudContractorsCount}
        user={user}
      />

      {/* Contractor Management Modals */}
      <ContractorModal
        isOpen={isContractorModalOpen}
        contractorToEdit={contractorToEdit}
        contractor={contractorToEdit}
        onClose={() => {
          setIsContractorModalOpen(false);
          setContractorToEdit(null);
        }}
        onSave={handleSaveContractor}
      />

      {/* Contractor Information & Profile Passport Modal */}
      <ContractorPassportModal
        isOpen={Boolean(viewingContractorPassport)}
        contractor={viewingContractorPassport}
        assets={assets}
        onClose={() => setViewingContractorPassport(null)}
        onEdit={(contractor) => {
          setViewingContractorPassport(null);
          setContractorToEdit(contractor);
          setIsContractorModalOpen(true);
        }}
        onViewContractorAssets={handleViewContractorAssets}
      />

      <EmergencyDirectoryModal
        isOpen={isEmergencyDirectoryOpen}
        onClose={() => setIsEmergencyDirectoryOpen(false)}
        contractors={contractors}
      />

      <ContractorDeleteConfirmModal
        isOpen={Boolean(deletingContractor)}
        contractor={deletingContractor}
        onClose={() => setDeletingContractor(null)}
        onConfirmDelete={handleConfirmDeleteContractor}
        onConfirm={handleConfirmDeleteContractor}
        linkedAssetsCount={deletingContractorLinkedAssetsCount}
      />

      <ContractorImportModal
        isOpen={isContractorImportModalOpen}
        onClose={() => setIsContractorImportModalOpen(false)}
        existingContractors={contractors}
        onContractorsImported={handleContractorsImported}
      />

      {/* Cloud Database & Real-Time Sync Modal */}
      <CloudSyncModal
        isOpen={isCloudSyncModalOpen}
        onClose={() => setIsCloudSyncModalOpen(false)}
        user={user}
        cloudSyncStatus={cloudSyncStatus}
        cloudAssetsCount={cloudAssetsCount}
        cloudContractorsCount={cloudContractorsCount}
        cloudPpmCount={cloudPpmCount}
        cloudChangeLogsCount={cloudChangeLogsCount}
        localAssetsCount={assets.length}
        localContractorsCount={contractors.length}
        localPpmCount={localPpmCount}
        lastCloudSyncTime={lastCloudSyncTime}
        errorMessage={cloudErrorMessage}
        assets={assets}
        contractors={contractors}
        changeLogs={sessionChanges}
        onSignIn={() => handleOpenSignInModal('synchronize real-time cloud data')}
        onSignOut={handleSignOutUser}
        onPushToCloud={handlePushToCloud}
        onPullFromCloud={handlePullFromCloud}
        onPushPpmToCloud={handlePushPpmToCloud}
        onPullPpmFromCloud={handlePullPpmFromCloud}
        onPushAssetsToCloud={handlePushAssetsToCloud}
        onPullAssetsFromCloud={handlePullAssetsFromCloud}
        onPushContractorsToCloud={handlePushContractorsToCloud}
        onPullContractorsFromCloud={handlePullContractorsFromCloud}
        onPushChangeLogsToCloud={handlePushChangeLogsToCloud}
        onPullChangeLogsFromCloud={handlePullChangeLogsFromCloud}
        onRestoreSnapshot={handleRestoreSnapshot}
        onPurgeAll={handlePurgeAll}
      />

      {/* Dual Sign-In Prompt Modal when attempting edits or clicking sign-in */}
      <GoogleSignInPromptModal
        isOpen={isSignInPromptOpen}
        onClose={() => setIsSignInPromptOpen(false)}
        onSignIn={handleSignInWithGoogle}
        onSignInWithPin={handleSignInWithPin}
        onCreatePin={handleCreatePinWithUser}
        actionDescription={signInPromptAction}
        teamMembers={teamMembers}
        accessRevokedMessage={accessRevokedMessage}
      />

      {/* Callouts Management Modals */}
      <NewCalloutModal
        isOpen={isNewCalloutOpen}
        onClose={() => {
          setIsNewCalloutOpen(false);
          setPreselectedAssetIdForCallout(undefined);
        }}
        onSave={handleSaveCallout}
        contractors={contractors}
        assets={assets}
        existingCallouts={callouts}
        currentUser={currentIdentity}
        preselectedAssetId={preselectedAssetIdForCallout}
      />

      <UpdateCalloutModal
        isOpen={Boolean(calloutToUpdate)}
        onClose={() => setCalloutToUpdate(null)}
        callout={calloutToUpdate}
        onSave={handleSaveCallout}
        currentUser={currentIdentity}
      />

      <CalloutDetailModal
        isOpen={Boolean(viewingCalloutDetail)}
        onClose={() => setViewingCalloutDetail(null)}
        callout={viewingCalloutDetail}
        onOpenUpdateModal={(c) => {
          setViewingCalloutDetail(null);
          setCalloutToUpdate(c);
        }}
      />

      {/* Private Per-User Personal Job Modal */}
      <PersonalJobModal
        isOpen={isPersonalJobModalOpen}
        onClose={() => {
          setIsPersonalJobModalOpen(false);
          setPersonalJobToEdit(null);
        }}
        onSave={handleSavePersonalJob}
        jobToEdit={personalJobToEdit}
        defaultStage={personalJobDefaultStage}
        assets={assets}
        buildings={buildings}
        currentUserDisplayName={currentUserDisplayName}
      />

    </div>
  );
}
