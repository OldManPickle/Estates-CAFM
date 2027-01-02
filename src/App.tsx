import React, { useState, useEffect, useMemo, useRef, useDeferredValue, Suspense, useCallback } from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { AssetAuditReviewStatus, AssetItem, AssetPpmRegime, BackupSectionKey, CalloutAssignmentType, CalloutPriority, ChecklistTemplate, CommercialVisibilitySettings, CompanyBackupDataset, CompanyBackupRecord, CompanyBrandingConfig, CompanyFullBackupPayload, CompanyMemberRole, CompanyRecord, ComplianceDocument, ContractorContract, ContractorMagicLink, ContractorPortalSubmission, ContractorQuote, CostCodeBudget, FilterState, PlatformAdminModuleId, PPMFrequency, PurchaseOrderRecord, RbacBaseRole, SFG20Tier, BSRIARisk, AssetStatus, ContractorSupplier, ContractorStatus, DatabaseSnapshot, CalloutRecord, PersonalJob, PersonalJobPriority, PersonalJobStage, ManagedTeamMember, UserMembershipRecord, UserSubRoleFlags } from './types';
import {
  applyCompanyBrandingCssVars,
  resolveEffectiveCompanyBranding,
  sanitizeCompanyBrandingInput,
  saveLocalCompanyBranding,
} from './utils/companyBranding';
import { syncContractorWithContracts } from './utils/contractorContracts';
import {
  resolveAssetFromFields,
  resolveContractorFromFields,
  resolvePpmRegimeById,
  type RelationalDataset,
  type RelationalEntityType,
} from './utils/relationalGraph';
import {
  parseDrawerEntryFromSearch,
  useDrawerStack,
  type DrawerStackEntry,
} from './hooks/useDrawerStack';
import type { EntityLinkActionPayload } from './components/shared/ConnectedRecordsPanel';
import {
  archiveComplianceDocument,
  deleteComplianceDocument,
  fetchAllCompanyDocuments,
  loadLocalComplianceDocuments,
  saveLocalComplianceDocuments,
  updateComplianceDocumentMetadata,
  uploadComplianceDocument,
} from './services/documentVaultService';
import {
  buildAsset360Data,
  resolveAssetGroups,
  resolveGroupForAsset,
  type AssetGroupSummary,
} from './utils/asset360';
import type { AssetGroupRollupCard } from './utils/assetGrouping';
import {
  fetchAllCompanyAssetGroupsAndAliases,
  loadLocalAssetGroupAliases,
  loadLocalExplicitAssetGroups,
  persistAssetGroupAliasRule,
  persistExplicitAssetGroup,
  removeAssetGroupAliasRule,
} from './services/assetGroupService';
import type { AssetNameAliasRule, ExplicitAssetGroup } from './types';
import type { Asset360Target } from './components/assets/Asset360View';
import type { AssetGroupSavePayload } from './components/assets/AssetGroupEditorDrawer';
import {
  saveChecklistTemplateToCloud,
  saveComplianceDocumentToCloud,
  saveContractorLinkToCloud,
  saveContractorSubmissionReviewToCloud,
  saveCostCodeToCloud,
  savePpmRegimeToCloud,
  savePurchaseOrderToCloud,
  updateCompanyBrandingInCloud,
} from './firebase';
import {
  fetchAllCompanyChecklistTemplates,
  fetchAllCompanyPpmRegimes,
  loadLocalChecklistTemplates,
  loadLocalPpmRegimes,
  removeCompanyPpmRegime,
  saveLocalChecklistTemplates,
  saveLocalPpmRegimes,
  syncAssetSummaryFromRegimes,
  upsertCompanyPpmRegime,
} from './services/ppmRegimeService';
import {
  fetchAllCompanyCostCodes,
  fetchAllCompanyPurchaseOrders,
  generateNextPoNumber,
  loadApprovalThresholdGbp,
  loadLocalCostCodes,
  loadLocalPurchaseOrders,
  removeCompanyCostCode,
  removeCompanyPurchaseOrder,
  saveApprovalThresholdGbp,
  saveLocalCostCodes,
  saveLocalPurchaseOrders,
  upsertCompanyCostCode,
  upsertCompanyPurchaseOrder,
  voidOrArchivePurchaseOrder,
} from './services/jobCostingService';
import {
  buildQuoteFromPortalSubmission,
  fetchAllCompanyQuotesAndSettings,
  loadLocalCommercialVisibilitySettings,
  loadLocalQuotes,
  recordQuoteCustomerDecision,
  removeCompanyQuote,
  upsertCompanyCommercialVisibilitySettings,
  upsertCompanyQuote,
} from './services/quotesService';
import {
  buildConvertedPurchaseOrderFromQuote,
  evaluateContractorComplianceWarnings,
} from './utils/commercialQuotes';
import type { QuoteEditorSeed } from './components/finance/QuoteEditorDrawer';
import {
  canHardDeleteRecord,
  findAnonymousDuplicateAlert,
  formatRbacBaseRoleLabel,
  getDefaultViewForActor,
  getRbacPermissions,
  resolveGuardedView,
  resolveRbacActor,
  scopeAssetsForActor,
  scopeComplianceDocumentsForActor,
  scopePurchaseOrdersForActor,
  scopeQuotesForActor,
  scopeReactiveJobsForActor,
  validateVoidArchiveReason,
  type AppViewId,
  type RbacActorContext,
} from './utils/rbac';
import {
  consumeInventorySkuStock,
  deleteInventorySku,
  fetchAllCompanyInventorySkus,
  loadLocalInventorySkus,
  upsertInventorySku,
} from './services/inventoryService';
import {
  dispatchWorkflowNotification,
  loadLocalNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './services/notificationService';
import {
  buildComplianceDocumentFromSubmission,
  buildRamsDocumentFromSubmission,
  fetchAllCompanyContractorLinksAndSubmissions,
  loadLocalContractorLinks,
  loadLocalContractorSubmissions,
  PUBLIC_CONTRACTOR_SUBS_CACHE_KEY,
  registerPublicContractorLinksInLocalCache,
  registerPublicSubmissionsInLocalCache,
  saveCompanyContractorSubmissionReview,
  saveLocalContractorLinks,
  saveLocalContractorSubmissions,
  upsertCompanyContractorLink,
} from './services/contractorPortalService';
import {
  createCompanyBackup,
  ensureDemoCompanyBackups,
  listCompanyBackups,
  loadCompanyBackupPayload,
  triggerBackupJsonDownload,
} from './services/companyBackupService';
import {
  buildCompanyBackupCounts,
  shouldRunAutoDailyCompanyBackup,
} from './utils/companyBackupHelpers';
import type { CompanyRollbackOptions } from './components/admin/CompanyBackupsCard';
import type { DocumentUploadPayload } from './components/documents/DocumentUploadModal';
import type { PurchaseOrderPrefillContext } from './components/finance/PurchaseOrderModal';
import type { ShareContractorLinkTarget } from './components/contractor-portal/ShareContractorLinkModal';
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
import {
  loadCalloutsFromStorage,
  saveCalloutsToStorage,
  migrateCalloutDatesAwayFromNovDec,
  IN_HOUSE_CONTRACTOR_ID,
  IN_HOUSE_CONTRACTOR_NAME,
  isInHouseAssigneeText,
  isInHouseCallout,
} from './utils/calloutStorage';
import { findAssetForCallout, reconcileCalloutsWithAssets } from './utils/calloutAssetLink';
import type { PublicReactiveReport, TenantBrandingSettings } from './types/tenantPortal';
import {
  buildDefaultTenantBranding,
  fetchTenantBranding,
  loadLocalTenantBranding,
  loadLocalTenantPublicReports,
  registerLocalTenantBranding,
  subscribeTenantPublicReports,
  syncCalloutToPublicAssetAlert,
  updateTenantPublicReportStatus,
} from './services/tenantPortalService';
import {
  loadPersonalJobsForUser,
  savePersonalJobsForUser,
  loadAssignedPersonalJobsByManager,
  saveAssignedPersonalJobsByManager,
  upsertPersonalJobForUserStorage,
  removePersonalJobFromUserStorage,
  isPersonalJobOwnedBy,
  sortPersonalJobs,
  hasSeededPersonalJobExamples,
  markPersonalJobExamplesSeeded,
} from './utils/personalJobsStorage';
import type {
  ProvisionedCompanyPinUser,
  ProvisionPinUsersResult,
  SeedDemoCompaniesResult,
} from './data/demoCompaniesSeeder';
import type { AllCompaniesCompletionSyncResult } from './utils/companyJobsCompletionSync';
import type { AllCompaniesWorkingYearSyncResult } from './utils/workingCompanyYearSync';
import { INITIAL_GOODENOUGH_CALLOUTS } from './data/defaultCallouts';
import {
  checkAndTriggerDailyAutoSnapshot,
  clearAllStoredSnapshots,
  getAvailableSectionsInSnapshot,
} from './utils/snapshotManager';
import { STANDARD_ASSET_SYSTEMS, toNaturalLanguageSystem, isUnassignedBuilding } from './utils/assetSystems';
import { getSFG20Meaning, getSFG20Code, inferSFG20Frequency } from './utils/sfg20Codes';
import { getCurrentMonthPpmCount, type MonthlyContractorGroup } from './utils/monthlyPpmSchedule';
import {
  BRAND_ICON_SRC,
  BRAND_LOGO_FULL_SRC,
  BRAND_NAME,
  BRAND_TAGLINE,
} from './utils/branding';
import {
  applyPpmCompletionToAsset,
  applyPpmCompletionToRegime,
  formatShortUkDate,
  getAssetPpmCompletionForMonth,
  isPpmInspectionFailed,
  type CompletePpmPayload,
  type PpmCompletionTarget,
} from './utils/ppmCompletion';
import { 
  Trash2, 
  AlertTriangle, 
  RotateCcw, 
  X, 
  Check, 
  QrCode,
  CloudDownload,
  Eye,
  ArrowLeftRight,
  ShieldCheck,
  LogOut,
  History,
  Megaphone
} from 'lucide-react';
import type { PlatformBroadcast, PlatformGlobalSettings } from './types';
import {
  subscribePlatformBroadcasts,
  subscribePlatformGlobalSettings,
} from './services/platformAdminService';
import { logImpersonationAsSuperAdmin } from './services/superAdminService';
import {
  DEFAULT_GLOBAL_SETTINGS,
  filterActiveBroadcastsForContext,
} from './utils/platformAdminHelpers';
import { Header } from './components/Header';
import { SidebarNav } from './components/layout/SidebarNav';
import type { SidebarSubItem } from './utils/sidebarNavigation';
import { FooterClock } from './components/FooterClock';
import type { ImportPpmSummary } from './components/ImportPpmScheduleModal';
import type { AssetImportCommitMeta } from './components/FileUploadModal';
import type { DataHubTab } from './components/DataHubView';
import type { CompliancePackType, ExportScope } from './utils/cafmDataEngine';
import type { AddTeamMemberInput } from './components/admin/UserManagementView';
import type { CreateCompanyInput, UpdateCompanyInput } from './components/admin/CompaniesManagementView';
import { OverdueAlertBanner } from './components/OverdueAlertBanner';
import { useBodyScrollLock } from './hooks/useBodyScrollLock';
import { SlideOverDrawer } from './components/shared/SlideOverDrawer';
import { useTheme } from './hooks/useTheme';
import {
  NavigationLayoutConfig,
  loadNavigationLayout,
  saveNavigationLayout,
} from './utils/navigationLayout';
import {
  loadSessionChanges,
  saveSessionChanges,
  mergeAndSortChangeLogs,
  recordSessionChange,
  clearSessionChanges,
  SESSION_CHANGE_RECORDED_EVENT,
  type SessionChangeRecordedDetail,
} from './data/appChanges';
import { SessionChangeLogEntry } from './types';
import { User } from 'firebase/auth';
import { QuotaExceededBanner } from './components/QuotaExceededBanner';
import type { LandingDemoTargetView } from './components/marketing/EstatesLandingPage';
import {
  buildGoodenoughDemoBundle,
  computeDemoPreviewCounts,
  DEMO_COMPANY_RECORD,
  DEMO_TOUR_STEPS,
  DEMO_USER_DISPLAY_NAME,
  DEMO_USER_ID,
  type DemoTourTryActionId,
} from './data/liveDemoData';
import {
  fetchJamCollegeLiveShowcase,
  loadCachedJamDemoShowcase,
  publishJamCollegeLiveShowcase,
  type JamDemoShowcasePayload,
} from './services/jamDemoShowcaseService';
import {
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_NAME,
  getActiveCompanyId,
  loadPersistedCompanyId,
  normalizeLegacyCompanyName,
  setActiveCompanyId,
} from './utils/companyContext';
import { 
  buildSeedEngineersForCompany,
  clearLegacyPinStorage,
  DEFAULT_MANAGED_TEAM_MEMBERS,
  extractPinCompanyId,
  extractPinUsername,
  formatCompanyMemberRoleLabel,
  getDefaultEngineersForCompany,
  getFormattedUserIdentity,
  getPortalAccessRole,
  getUserDisplayName,
  getUserRoleLabel,
  isManagerOrAdminUser,
  isPinUser,
  isSuperAdminUser,
  isTeamMembersRosterCleared,
  loadStoredTeamMembers,
  normalizeCompanyMemberRole,
  saveTeamMembersToStorage,
  setTeamMembersRosterCleared,
  sortTeamMembers,
  teamMemberDocIdFromUsername,
} from './utils/userAuth';
import {
  CreateReactiveJobInput,
  EngineerActor,
  ReactiveBreakdownJob,
} from './types/reactiveJob';
import {
  addClientFacingUpdateToJob,
  addReactiveJobNote,
  assignReactiveJob,
  attachBeforeAfterPhotoOnJob,
  buildReactiveJobFromCallout,
  bulkAssignReactiveJobs,
  claimAndStartReactiveJob,
  claimOpenPoolJobAtomically,
  completeReactiveJob,
  confirmCompletedJobByRequester,
  createReactiveBreakdownJob,
  createSeedReactiveJobsForCompany,
  deleteReactiveJob,
  getSyncedReactiveJobIdForCallout,
  linkAssetToReactiveJob,
  loadLocalReactiveJobs,
  markReactiveJobEscalated,
  pauseReactiveJob,
  persistReconciledReactiveJobsToCloud,
  reconcileReactiveJobEngineers,
  recordBarcodeConsumptionOnJob,
  reopenReactiveJob,
  resumeReactiveJob,
  saveLocalReactiveJobs,
  seedReactiveJobsBatchToCloud,
  startReactiveJob,
  subscribeTenantReactiveJobs,
  updateInternalNotesOnJob,
  updatePermitToWorkOnJob,
  upsertReactiveJobFromCallout,
} from './services/reactiveJobsService';
import {
  auth,
  testConnection,
  subscribeToAuth,
  loginWithGoogle,
  loginWithPin,
  createAccountWithPin,
  logoutUser,
  claimActiveUserSession,
  hasPendingSessionClaim,
  subscribeToActiveUserSession,
  waitForPendingSessionClaim,
  ensureDefaultCompanyBootstrapped,
  migrateLegacyCompanyNamesInCloud,
  subscribeToCompanyById,
  fetchCompaniesOnce,
  subscribeToCompanies,
  createCompanyInCloud,
  updateCompanyInCloud,
  updateCompanySelfAssignSetting,
  deleteCompanyInCloud,
  subscribeToUserMembership,
  upsertUserMembership,
  revokeUserMembership,
  ensurePinUserMembership,
  subscribeToAssets,
  subscribeToCallouts,
  subscribeToPersonalJobs,
  subscribeToAssignedPersonalJobs,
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
  fetchPersonalJobsFromCloud,
  replacePersonalJobsInCloud,
  fetchTeamMembersFromCloud,
  replaceTeamMembersInCloud,
  getCloudAssetCount,
  getCloudContractorCount,
  getCloudPpmScheduleCount,
  getCloudCalloutsCount,
  getCloudChangeLogsCount,
  getCloudPersonalJobsCount,
  getCloudTeamMembersCount,
  extractPpmScheduleItems,
  applyPpmSchedulesToAssets,
  extractComplianceRiskItems,
  applyComplianceRiskItemsToAssets,
  purgeAllCloudData,
  setCloudPurgeActive,
  isCloudPurgeInProgress,
  isExpectedPinAuthError,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
  clearQuotaCooldown,
  probeFirestoreReadQuota,
  withTimeout,
} from './firebase';
import {
  clearAllClientDataCache,
  DEFAULT_COLLECTION_TTL_MS,
  fetchWithCache,
  makeTenantCacheKey,
  REFERENCE_COLLECTION_TTL_MS,
  setCachedData,
} from './utils/clientDataCache';
import { ModuleSkeletonFallback } from './components/shared/LoadMoreBar';
import {
  buildSessionDisplacedMessage,
  evaluateSessionSnapshot,
  getStoredSessionId,
} from './utils/singleSession';
import {
  isCompanySubscriptionActive,
  isCompanySubscriptionBlockedForNewSeats,
  parseBillingReturnFromSearch,
  syncCompanySeatsWithStripe,
} from './services/stripeBillingService';
import { formatEstimatedMonthlyTotalGbp } from './utils/stripePaymentLinks';
import {
  parseOnboardingReturnFromSearch,
  type OnboardingReturnParams,
} from './utils/companyOnboarding';

// Lazy-loaded secondary views and modals with automatic retry & stale-chunk recovery
const FilterToolbar = lazyWithRetry(() => import('./components/FilterToolbar').then((m) => ({ default: m.FilterToolbar })));
const AssetTable = lazyWithRetry(() => import('./components/AssetTable').then((m) => ({ default: m.AssetTable })));
const EstatesLandingPage = lazyWithRetry(() => import('./components/marketing/EstatesLandingPage').then((m) => ({ default: m.EstatesLandingPage })));
const GoogleSignInPromptModal = lazyWithRetry(() => import('./components/auth/GoogleSignInPromptModal').then((m) => ({ default: m.GoogleSignInPromptModal })));
const DemoShowcaseBanner = lazyWithRetry(() => import('./components/demo/DemoShowcaseBanner').then((m) => ({ default: m.DemoShowcaseBanner })));
const DemoGuidedTourCard = lazyWithRetry(() => import('./components/demo/DemoGuidedTourCard').then((m) => ({ default: m.DemoGuidedTourCard })));
const DemoReadOnlyModal = lazyWithRetry(() => import('./components/demo/DemoReadOnlyModal').then((m) => ({ default: m.DemoReadOnlyModal })));
const RequestAccessModal = lazyWithRetry(() => import('./components/demo/RequestAccessModal').then((m) => ({ default: m.RequestAccessModal })));
const CompanyOnboardingWizardModal = lazyWithRetry(() => import('./components/onboarding/CompanyOnboardingWizardModal').then((m) => ({ default: m.CompanyOnboardingWizardModal })));
const OnboardingWelcomeModal = lazyWithRetry(() => import('./components/onboarding/OnboardingWelcomeModal').then((m) => ({ default: m.OnboardingWelcomeModal })));
const HomeOverviewView = lazyWithRetry(() => import('./components/home/HomeOverviewView').then((m) => ({ default: m.HomeOverviewView })));
const SummaryCards = lazyWithRetry(() => import('./components/SummaryCards').then((m) => ({ default: m.SummaryCards })));
const MonthlyPpmScheduleView = lazyWithRetry(() => import('./components/ppm/MonthlyPpmScheduleView').then((m) => ({ default: m.MonthlyPpmScheduleView })));
const ContractorsView = lazyWithRetry(() => import('./components/contractors/ContractorsView').then((m) => ({ default: m.ContractorsView })));
const ReactiveBreakdownView = lazyWithRetry(() => import('./components/reactive/ReactiveBreakdownView').then((m) => ({ default: m.ReactiveBreakdownView })));
const EngineerExecutionWorkspace = lazyWithRetry(() => import('./components/reactive/EngineerExecutionWorkspace').then((m) => ({ default: m.EngineerExecutionWorkspace })));
const StandardUserPortalView = lazyWithRetry(() => import('./components/portal/StandardUserPortalView').then((m) => ({ default: m.StandardUserPortalView })));
const NavigationCustomizerView = lazyWithRetry(() => import('./components/settings/NavigationCustomizerView').then((m) => ({ default: m.NavigationCustomizerView })));
const EngineerMobilePage = lazyWithRetry(() => import('./components/reactive/EngineerMobilePage').then((m) => ({ default: m.EngineerMobilePage })));
const MaintenanceAuditTrailView = lazyWithRetry(() => import('./components/audit/MaintenanceAuditTrailView').then((m) => ({ default: m.MaintenanceAuditTrailView })));
const DocumentVaultView = lazyWithRetry(() => import('./components/documents/DocumentVaultView').then((m) => ({ default: m.DocumentVaultView })));
const JobCostingView = lazyWithRetry(() => import('./components/finance/JobCostingView').then((m) => ({ default: m.JobCostingView })));
const PurchaseOrderModal = lazyWithRetry(() => import('./components/finance/PurchaseOrderModal').then((m) => ({ default: m.PurchaseOrderModal })));
const QuoteEditorDrawer = lazyWithRetry(() => import('./components/finance/QuoteEditorDrawer').then((m) => ({ default: m.QuoteEditorDrawer })));
const QuoteComparisonDrawer = lazyWithRetry(() => import('./components/finance/QuoteComparisonDrawer').then((m) => ({ default: m.QuoteComparisonDrawer })));
const CustomerCommercialDrawer = lazyWithRetry(() => import('./components/finance/CustomerCommercialDrawer').then((m) => ({ default: m.CustomerCommercialDrawer })));
const ShareContractorLinkModal = lazyWithRetry(() => import('./components/contractor-portal/ShareContractorLinkModal').then((m) => ({ default: m.ShareContractorLinkModal })));
const ContractorReviewQueueModal = lazyWithRetry(() => import('./components/contractor-portal/ContractorReviewQueueModal').then((m) => ({ default: m.ContractorReviewQueueModal })));
const ContractorMagicLinkPage = lazyWithRetry(() => import('./components/contractor-portal/ContractorMagicLinkPage').then((m) => ({ default: m.ContractorMagicLinkPage })));
const PersonalJobTrackerView = lazyWithRetry(() => import('./components/personal-jobs/PersonalJobTrackerView').then((m) => ({ default: m.PersonalJobTrackerView })));
const ChangeLogView = lazyWithRetry(() => import('./components/changelog/ChangeLogView').then((m) => ({ default: m.ChangeLogView })));
const DataHubView = lazyWithRetry(() => import('./components/DataHubView').then((m) => ({ default: m.DataHubView })));
const UserManagementView = lazyWithRetry(() => import('./components/admin/UserManagementView').then((m) => ({ default: m.UserManagementView })));
const CompaniesManagementView = lazyWithRetry(() => import('./components/admin/CompaniesManagementView').then((m) => ({ default: m.CompaniesManagementView })));
const BoardCompliancePackDrawer = lazyWithRetry(() => import('./components/reports/BoardCompliancePackDrawer').then((m) => ({ default: m.BoardCompliancePackDrawer })));
const BoardCompliancePackStudio = lazyWithRetry(() => import('./components/reports/BoardCompliancePackDrawer').then((m) => ({ default: m.BoardCompliancePackStudio })));
const HelpdeskView = lazyWithRetry(() => import('./components/helpdesk/HelpdeskView').then((m) => ({ default: m.HelpdeskView })));
const FloatingHelpdeskWidget = lazyWithRetry(() => import('./components/helpdesk/FloatingHelpdeskWidget').then((m) => ({ default: m.FloatingHelpdeskWidget })));
const UnifiedConnectedHubView = lazyWithRetry(() => import('./components/connected-hub/UnifiedConnectedHubView').then((m) => ({ default: m.UnifiedConnectedHubView })));
const Sfg20ComplianceHubView = lazyWithRetry(() => import('./components/compliance/Sfg20ComplianceHubView').then((m) => ({ default: m.Sfg20ComplianceHubView })));
const PermitsAndGateView = lazyWithRetry(() => import('./components/permits/PermitsAndGateView').then((m) => ({ default: m.PermitsAndGateView })));
const ContractorOnSiteLedgerView = lazyWithRetry(() => import('./components/contractors/ContractorOnSiteLedgerView').then((m) => ({ default: m.ContractorOnSiteLedgerView })));
import type { ContractorSiteVisitRecord, PermitToWorkRecord } from './types';
import {
  computeVisitDurationMinutes,
  formatDurationHm,
  seedDemoPermitsAndVisits,
} from './utils/permitToWorkEngine';
import {
  fetchContractorSiteVisitsFromCloud,
  fetchPermitsToWorkFromCloud,
  saveContractorSiteVisitToCloud,
  savePermitToWorkToCloud,
} from './firebase';
import { EntityPeekProvider } from './components/shared/EntityPeekContext';
import { fetchApprovedLearnedQas } from './services/helpdeskAiService';
import type { HelpdeskLearnedQa } from './utils/helpdeskEngine';
import type { HelpdeskRoleTag } from './data/helpdeskKnowledgeBase';

const AssetEditWindowModal = lazyWithRetry(() => import('./components/AssetEditWindowModal').then((m) => ({ default: m.AssetEditWindowModal })));
const BatchEditModal = lazyWithRetry(() => import('./components/BatchEditModal').then((m) => ({ default: m.BatchEditModal })));
const FileUploadModal = lazyWithRetry(() => import('./components/FileUploadModal').then((m) => ({ default: m.FileUploadModal })));
const ImportPpmScheduleModal = lazyWithRetry(() => import('./components/ImportPpmScheduleModal').then((m) => ({ default: m.ImportPpmScheduleModal })));
const DeletePpmScheduleModal = lazyWithRetry(() => import('./components/DeletePpmScheduleModal').then((m) => ({ default: m.DeletePpmScheduleModal })));
const CompletePpmModal = lazyWithRetry(() => import('./components/ppm/CompletePpmModal').then((m) => ({ default: m.CompletePpmModal })));
const PpmScheduleDetailDrawer = lazyWithRetry(() => import('./components/ppm/PpmScheduleDetailDrawer').then((m) => ({ default: m.PpmScheduleDetailDrawer })));
const Asset360View = lazyWithRetry(() => import('./components/assets/Asset360View').then((m) => ({ default: m.Asset360View })));
const AssetAliasMergeDrawer = lazyWithRetry(() => import('./components/assets/AssetAliasMergeDrawer').then((m) => ({ default: m.AssetAliasMergeDrawer })));
const ReactiveJobDetailModal = lazyWithRetry(() => import('./components/reactive/ReactiveJobDetailModal').then((m) => ({ default: m.ReactiveJobDetailModal })));
const FrameworkGuideModal = lazyWithRetry(() => import('./components/FrameworkGuideModal').then((m) => ({ default: m.FrameworkGuideModal })));
const UserGuideModal = lazyWithRetry(() => import('./components/UserGuideModal').then((m) => ({ default: m.UserGuideModal })));
const AssetPassportModal = lazyWithRetry(() => import('./components/AssetPassportModal').then((m) => ({ default: m.AssetPassportModal })));
const QRStickerModal = lazyWithRetry(() => import('./components/QRStickerModal').then((m) => ({ default: m.QRStickerModal })));
const AssetCreationWindowModal = lazyWithRetry(() => import('./components/AssetCreationWindowModal').then((m) => ({ default: m.AssetCreationWindowModal })));
const CloneAssetConfirmationModal = lazyWithRetry(() => import('./components/CloneAssetConfirmationModal').then((m) => ({ default: m.CloneAssetConfirmationModal })));
const ContractorModal = lazyWithRetry(() => import('./components/contractors/ContractorModal').then((m) => ({ default: m.ContractorModal })));
const ContractorPassportModal = lazyWithRetry(() => import('./components/contractors/ContractorPassportModal').then((m) => ({ default: m.ContractorPassportModal })));
const ContractorImportModal = lazyWithRetry(() => import('./components/contractors/ContractorImportModal').then((m) => ({ default: m.ContractorImportModal })));
const EmergencyDirectoryModal = lazyWithRetry(() => import('./components/contractors/EmergencyDirectoryModal').then((m) => ({ default: m.EmergencyDirectoryModal })));
const ContractorDeleteConfirmModal = lazyWithRetry(() => import('./components/contractors/ContractorDeleteConfirmModal').then((m) => ({ default: m.ContractorDeleteConfirmModal })));
const NewCalloutModal = lazyWithRetry(() => import('./components/callouts/NewCalloutModal').then((m) => ({ default: m.NewCalloutModal })));
const UpdateCalloutModal = lazyWithRetry(() => import('./components/callouts/UpdateCalloutModal').then((m) => ({ default: m.UpdateCalloutModal })));
const CalloutDetailModal = lazyWithRetry(() => import('./components/callouts/CalloutDetailModal').then((m) => ({ default: m.CalloutDetailModal })));
const PersonalJobModal = lazyWithRetry(() => import('./components/personal-jobs/PersonalJobModal').then((m) => ({ default: m.PersonalJobModal })));
const CloudSyncModal = lazyWithRetry(() => import('./components/CloudSyncModal').then((m) => ({ default: m.CloudSyncModal })));
const RestoreBackupModal = lazyWithRetry(() => import('./components/RestoreBackupModal').then((m) => ({ default: m.RestoreBackupModal })));
const CommandPaletteModal = lazyWithRetry(() => import('./components/shared/CommandPaletteModal').then((m) => ({ default: m.CommandPaletteModal })));
const ActionInboxDrawer = lazyWithRetry(() => import('./components/shared/ActionInboxDrawer').then((m) => ({ default: m.ActionInboxDrawer })));
const VisualConnectionMapDrawer = lazyWithRetry(() => import('./components/shared/VisualConnectionMapDrawer').then((m) => ({ default: m.VisualConnectionMapDrawer })));
import type { ConnectionMapFocusTarget } from './components/shared/VisualConnectionMapDrawer';
import { buildActionInboxSummary } from './utils/actionInboxEngine';

const hasLocalFlag = (key: string): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
};

const setLocalFlag = (key: string): void => {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, 'true');
    }
  } catch {
    // ignore storage quota errors
  }
};

const FullPageLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
    <div className="flex items-center gap-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
      <span className="w-5 h-5 border-2 border-blue-200 dark:border-blue-900 border-t-blue-700 dark:border-t-blue-400 rounded-full animate-spin" />
      <span>Loading {BRAND_NAME}...</span>
    </div>
  </div>
);

const ViewLoadingFallback: React.FC = () => <ModuleSkeletonFallback />;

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
  assignedContractor: '',
};

const EMPTY_COMPANIES: CompanyRecord[] = [];

export default function App() {
  const { theme, setTheme, isDark } = useTheme();
  const [preAuthView, setPreAuthView] = useState<'landing' | 'login'>('landing');
  const [activeCompanyId, setActiveCompanyIdState] = useState<string>(() => {
    const initial = loadPersistedCompanyId();
    setActiveCompanyId(initial);
    return initial;
  });
  const [companies, setCompanies] = useState<CompanyRecord[]>(() => {
    try {
      const cached = localStorage.getItem('estates_cafm_superadmin_companies_cache_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed.map((c: CompanyRecord) => ({
            ...c,
            name: normalizeLegacyCompanyName(c.name, c.id),
          }));
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [provisionedPinUsers, setProvisionedPinUsers] = useState<ProvisionedCompanyPinUser[]>([]);
  const [activeCompanyRecord, setActiveCompanyRecord] = useState<CompanyRecord | null>(null);
  const [userMembership, setUserMembership] = useState<UserMembershipRecord | null>(null);
  const [hasLoadedMembership, setHasLoadedMembership] = useState<boolean>(false);

  const [assets, setAssets] = useState<AssetItem[]>(() => loadStoredAssets(activeCompanyId));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [activeView, setActiveView] = useState<AppViewId>('home');
  const [demoRbacPreview, setDemoRbacPreview] = useState<
    'admin' | 'engineer' | 'standard_user' | 'client_approver'
  >('admin');
  const [demoAllowSelfAssign, setDemoAllowSelfAssign] = useState<boolean>(false);
  const [companyBrandingOverride, setCompanyBrandingOverride] =
    useState<CompanyBrandingConfig | null>(null);
  const [rbacRedirectNotice, setRbacRedirectNotice] = useState<string | null>(null);
  const [voidArchivePrompt, setVoidArchivePrompt] = useState<{
    kind: 'purchase_order' | 'compliance_document';
    recordTitle: string;
    guardReason: string;
    po?: PurchaseOrderRecord;
    docItem?: ComplianceDocument;
  } | null>(null);
  const [voidArchiveReasonInput, setVoidArchiveReasonInput] = useState<string>('');
  const [voidArchiveError, setVoidArchiveError] = useState<string | null>(null);
  const [isVoidArchiving, setIsVoidArchiving] = useState<boolean>(false);
  const [asset360Target, setAsset360Target] = useState<Asset360Target>({ mode: 'group' });
  const [explicitAssetGroups, setExplicitAssetGroups] = useState<ExplicitAssetGroup[]>(() =>
    loadLocalExplicitAssetGroups(activeCompanyId)
  );
  const [assetAliasRules, setAssetAliasRules] = useState<AssetNameAliasRule[]>(() =>
    loadLocalAssetGroupAliases(activeCompanyId)
  );
  const [isAliasMergeDrawerOpen, setIsAliasMergeDrawerOpen] = useState<boolean>(false);
  const [superAdminModule, setSuperAdminModule] = useState<PlatformAdminModuleId>('overview');
  const lastWorkspaceViewRef = useRef<Exclude<AppViewId, 'customize-nav'>>('home');
  const [complianceDocuments, setComplianceDocuments] = useState<ComplianceDocument[]>(() =>
    loadLocalComplianceDocuments(activeCompanyId)
  );
  const [ppmRegimes, setPpmRegimes] = useState<AssetPpmRegime[]>(() =>
    loadLocalPpmRegimes(activeCompanyId)
  );
  const [customChecklistTemplates, setCustomChecklistTemplates] = useState<ChecklistTemplate[]>(() =>
    loadLocalChecklistTemplates(activeCompanyId)
  );
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRecord[]>(() =>
    loadLocalPurchaseOrders(activeCompanyId)
  );
  const [quotes, setQuotes] = useState<ContractorQuote[]>(() =>
    loadLocalQuotes(activeCompanyId)
  );
  const [commercialVisibilitySettings, setCommercialVisibilitySettings] =
    useState<CommercialVisibilitySettings>(() =>
      loadLocalCommercialVisibilitySettings(activeCompanyId)
    );
  const [isQuoteEditorOpen, setIsQuoteEditorOpen] = useState<boolean>(false);
  const [editingQuote, setEditingQuote] = useState<ContractorQuote | null>(null);
  const [revisionBaseQuote, setRevisionBaseQuote] = useState<ContractorQuote | null>(null);
  const [quoteEditorSeed, setQuoteEditorSeed] = useState<QuoteEditorSeed | null>(null);
  const [comparingRfqGroupId, setComparingRfqGroupId] = useState<string | null>(null);
  const [customerCommercialScope, setCustomerCommercialScope] = useState<{
    title: string;
    quotes: ContractorQuote[];
    purchaseOrders: PurchaseOrderRecord[];
  } | null>(null);
  const [costCodes, setCostCodes] = useState<CostCodeBudget[]>(() =>
    loadLocalCostCodes(activeCompanyId)
  );
  const [poApprovalThresholdGbp, setPoApprovalThresholdGbp] = useState<number>(() =>
    loadApprovalThresholdGbp(activeCompanyId)
  );
  const [isPurchaseOrderModalOpen, setIsPurchaseOrderModalOpen] = useState<boolean>(false);
  const [editingPurchaseOrder, setEditingPurchaseOrder] = useState<PurchaseOrderRecord | null>(null);
  const [purchaseOrderPrefill, setPurchaseOrderPrefill] = useState<PurchaseOrderPrefillContext | null>(null);
  const [contractorLinks, setContractorLinks] = useState<ContractorMagicLink[]>(() =>
    loadLocalContractorLinks(activeCompanyId)
  );
  const [contractorSubmissions, setContractorSubmissions] = useState<ContractorPortalSubmission[]>(() =>
    loadLocalContractorSubmissions(activeCompanyId)
  );
  const [inventorySkus, setInventorySkus] = useState<import('./types').InventorySkuItem[]>(() =>
    loadLocalInventorySkus(activeCompanyId)
  );
  const [tenantNotifications, setTenantNotifications] = useState<
    import('./types').TenantNotificationRecord[]
  >(() => loadLocalNotifications(activeCompanyId));
  const [shareContractorTarget, setShareContractorTarget] = useState<ShareContractorLinkTarget | null>(null);
  const [isContractorReviewQueueOpen, setIsContractorReviewQueueOpen] = useState<boolean>(false);
  const [previewContractorLink, setPreviewContractorLink] = useState<ContractorMagicLink | null>(null);
  const [dataHubInitialTab, setDataHubInitialTab] = useState<DataHubTab>('exports');
  const [teamMembers, setTeamMembers] = useState<ManagedTeamMember[]>(() => loadStoredTeamMembers(activeCompanyId));
  const [hasLoadedTeamMembersFromCloud, setHasLoadedTeamMembersFromCloud] = useState<boolean>(false);
  const [accessRevokedMessage, setAccessRevokedMessage] = useState<string | null>(null);
  const lastPersistedAssetsRef = useRef<AssetItem[] | null>(null);

  // Contractors & Suppliers Module State
  const [contractors, setContractors] = useState<ContractorSupplier[]>(() => loadStoredContractors(activeCompanyId));
  const [isContractorModalOpen, setIsContractorModalOpen] = useState<boolean>(false);
  const [contractorToEdit, setContractorToEdit] = useState<ContractorSupplier | null>(null);
  const [viewingContractorPassport, setViewingContractorPassport] = useState<ContractorSupplier | null>(null);
  const [isContractorImportModalOpen, setIsContractorImportModalOpen] = useState<boolean>(false);
  const [contractorImportNotice, setContractorImportNotice] = useState<{ count: number; mode: string } | null>(null);
  const [isEmergencyDirectoryOpen, setIsEmergencyDirectoryOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isActionInboxOpen, setIsActionInboxOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [activeSidebarSubItemId, setActiveSidebarSubItemId] = useState<string | null>(null);
  const [connectedHubInitialTab, setConnectedHubInitialTab] = useState<
    'workstreams' | 'connector-map' | 'paperwork-gate'
  >('workstreams');
  const [ppmInitialViewMode, setPpmInitialViewMode] = useState<
    'pipeline' | 'action' | 'matrix' | 'calendar' | 'board' | undefined
  >(undefined);
  const [reactiveSidebarSubTab, setReactiveSidebarSubTab] = useState<
    'pipeline' | 'board' | 'list' | 'timeline' | 'qr-page' | undefined
  >(undefined);
  const [jobCostingInitialTab, setJobCostingInitialTab] = useState<
    'pipeline' | 'pos' | 'quotes' | 'customer' | 'spares' | undefined
  >(undefined);
  const [vaultInitialTab, setVaultInitialTab] = useState<
    'pipeline' | 'folders' | 'files' | 'reminders' | undefined
  >(undefined);
  const [permitsInitialTab, setPermitsInitialTab] = useState<
    'pipeline' | 'live_gate' | 'active_permits' | 'history' | undefined
  >(undefined);
  const [assetRegisterInitialViewMode, setAssetRegisterInitialViewMode] = useState<
    'pipeline' | 'cards' | 'table' | undefined
  >(undefined);
  const [riskSubTab, setRiskSubTab] = useState<'overview' | 'sfg20-governance' | 'sfg20-resources'>(
    'overview',
  );
  const [contractorsSubTab, setContractorsSubTab] = useState<'directory' | 'ptw-gate' | 'attendance-ledger'>('directory');
  const [attendanceLedgerContractorFilter, setAttendanceLedgerContractorFilter] = useState<string>('all');
  const [permitsToWork, setPermitsToWork] = useState<PermitToWorkRecord[]>([]);
  const [contractorSiteVisits, setContractorSiteVisits] = useState<ContractorSiteVisitRecord[]>([]);

  // Global Cmd+K / Ctrl+K shortcut for instant Command Palette Quick Jump
  useEffect(() => {
    const handleGlobalCommandShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalCommandShortcut);
    return () => window.removeEventListener('keydown', handleGlobalCommandShortcut);
  }, []);
  const [deletingContractor, setDeletingContractor] = useState<ContractorSupplier | null>(null);

  // Callouts & Breakdown Defect Log Module State
  const [callouts, setCallouts] = useState<CalloutRecord[]>(() => loadCalloutsFromStorage(activeCompanyId));
  // Always connect every callout to a real asset in the active company's register by default
  const linkedCallouts = useMemo(
    () => reconcileCalloutsWithAssets(callouts, assets),
    [callouts, assets]
  );
  const [isNewCalloutOpen, setIsNewCalloutOpen] = useState<boolean>(false);
  const [calloutToUpdate, setCalloutToUpdate] = useState<CalloutRecord | null>(null);
  const [tenantBranding, setTenantBranding] = useState<TenantBrandingSettings>(() =>
    loadLocalTenantBranding(activeCompanyId, DEFAULT_COMPANY_NAME, [])
  );
  const [tenantPublicReports, setTenantPublicReports] = useState<PublicReactiveReport[]>(() =>
    loadLocalTenantPublicReports(activeCompanyId)
  );
  const [reactiveJobs, setReactiveJobs] = useState<ReactiveBreakdownJob[]>(() =>
    loadLocalReactiveJobs(activeCompanyId, {
      seedIfEmpty: activeCompanyId === DEFAULT_COMPANY_ID,
    })
  );
  const [isEngineerMobileOpen, setIsEngineerMobileOpen] = useState<boolean>(false);
  const [reactivePopoutTrigger, setReactivePopoutTrigger] = useState<number>(0);
  const [calloutInitialSubTab, setCalloutInitialSubTab] = useState<'log' | 'qr-studio'>('log');
  const [calloutInitialQrAssetId, setCalloutInitialQrAssetId] = useState<string | null>(null);
  const [viewingCalloutDetail, setViewingCalloutDetail] = useState<CalloutRecord | null>(null);
  const [preselectedAssetIdForCallout, setPreselectedAssetIdForCallout] = useState<string | undefined>(undefined);
  const [newJobDefaultType, setNewJobDefaultType] = useState<CalloutAssignmentType | undefined>(undefined);
  const [newJobInitialContext, setNewJobInitialContext] = useState<{
    description?: string;
    site?: string;
    location?: string;
    priority?: CalloutPriority;
    sourceReactiveJobId?: string;
  } | null>(null);
  const [cloudCalloutsCount, setCloudCalloutsCount] = useState<number>(0);

  // Private Per-User Personal Job Tracker State (never logged to shared Change Log)
  const [personalJobs, setPersonalJobs] = useState<PersonalJob[]>([]);
  const [assignedByMeJobs, setAssignedByMeJobs] = useState<PersonalJob[]>([]);
  const [isPersonalJobModalOpen, setIsPersonalJobModalOpen] = useState<boolean>(false);
  const [personalJobToEdit, setPersonalJobToEdit] = useState<PersonalJob | null>(null);
  const [personalJobDefaultStage, setPersonalJobDefaultStage] = useState<PersonalJobStage>('aware');
  const [personalJobDefaultAssignMode, setPersonalJobDefaultAssignMode] = useState<boolean>(false);
  const [personalJobDefaultAssigneeMemberId, setPersonalJobDefaultAssigneeMemberId] = useState<string | null>(null);

  // Modals & Passport / QR State
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [editingAssetInitialTab, setEditingAssetInitialTab] = useState<'details' | 'ppm' | 'compliance' | 'cloc' | 'logs'>('details');
  const [editingAssetHighlightCalloutId, setEditingAssetHighlightCalloutId] = useState<string | null>(null);
  const [editingAssetHighlightReactiveJobId, setEditingAssetHighlightReactiveJobId] = useState<string | null>(null);
  const [isNewAssetOpen, setIsNewAssetOpen] = useState<boolean>(false);
  const [newlyCreatedAssetId, setNewlyCreatedAssetId] = useState<string | null>(null);
  const [createdSuccessNotice, setCreatedSuccessNotice] = useState<{ asset: AssetItem } | null>(null);
  const [assetsToClone, setAssetsToClone] = useState<AssetItem[] | null>(null);
  const [cloneSuccessNotice, setCloneSuccessNotice] = useState<{ count: number; firstCode: string } | null>(null);
  const [viewingPassportAsset, setViewingPassportAsset] = useState<AssetItem | null>(null);
  const [passportInitialTab, setPassportInitialTab] = useState<'overview' | 'ppm' | 'compliance' | 'documents' | 'costing' | 'ownership' | 'logs'>('overview');
  const [passportHighlightCalloutId, setPassportHighlightCalloutId] = useState<string | null>(null);
  const [passportHighlightReactiveJobId, setPassportHighlightReactiveJobId] = useState<string | null>(null);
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
  const [ppmCompletionTarget, setPpmCompletionTarget] = useState<PpmCompletionTarget | null>(null);
  const [ppmCompletionNotice, setPpmCompletionNotice] = useState<{
    count: number;
    headline: string;
    detail: string;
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

  // Interactive Live Demo State (JAM College Full Interactive Sandbox — uses all live JAM College estate data)
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [isDemoTourOpen, setIsDemoTourOpen] = useState<boolean>(false);
  const [demoTourStepIndex, setDemoTourStepIndex] = useState<number>(0);
  const [demoReadOnlyAction, setDemoReadOnlyAction] = useState<string | null>(null);
  const [isRequestAccessOpen, setIsRequestAccessOpen] = useState<boolean>(false);
  const [isOnboardingWizardOpen, setIsOnboardingWizardOpen] = useState<boolean>(false);
  const [onboardingReturn, setOnboardingReturn] = useState<OnboardingReturnParams | null>(() =>
    typeof window !== 'undefined' ? parseOnboardingReturnFromSearch(window.location.search) : null
  );
  const [signInPrefill, setSignInPrefill] = useState<{
    companyCode: string;
    username: string;
  } | null>(null);

  useEffect(() => {
    if (!onboardingReturn || typeof window === 'undefined') return;
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('onboarding');
      cleanUrl.searchParams.delete('signupId');
      cleanUrl.searchParams.delete('session_id');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    } catch {
      // ignore history errors
    }
  }, [onboardingReturn]);
  const [jamDemoShowcase, setJamDemoShowcase] = useState<JamDemoShowcasePayload | null>(() =>
    loadCachedJamDemoShowcase()
  );
  const [demoShowcaseRefreshTick, setDemoShowcaseRefreshTick] = useState<number>(0);
  const demoEnteredWithCloudRef = useRef<boolean>(false);

  // One-time cleanup of legacy PIN storage
  useEffect(() => {
    clearLegacyPinStorage();
  }, []);

  const blockIfDemo = useCallback(
    (actionDescription: string = 'modify data in this live demo'): boolean => {
      if (isDemoMode) {
        setDemoReadOnlyAction(actionDescription);
        return true;
      }
      return false;
    },
    [isDemoMode]
  );

  // Guard mutation actions: intercepts demo mode with read-only modal for admin/cloud ops, or prompts Sign-In if unauthenticated
  const requireAuth = (actionDescription: string = 'make changes'): boolean => {
    if (isDemoMode) {
      setDemoReadOnlyAction(actionDescription);
      return false;
    }
    if (!user) {
      setSignInPromptAction(actionDescription);
      setIsSignInPromptOpen(true);
      return false;
    }
    return true;
  };

  // Allow safe in-memory interactive mutations in the JAM College live sandbox without writing to localStorage or Firestore
  const requireAuthOrDemo = (actionDescription: string = 'make changes'): boolean => {
    if (isDemoMode) return true;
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
  useEffect(() => {
    const cid = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    setInventorySkus(loadLocalInventorySkus(cid));
    setTenantNotifications(loadLocalNotifications(cid));
    if (!isDemoMode && user) {
      void fetchAllCompanyInventorySkus(cid, { isDemoMode: false }).then(setInventorySkus);
    }
  }, [activeCompanyId, isDemoMode, user]);
  // Real-time cross-tab sync so contractor portal submissions made in another tab appear live immediately
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== PUBLIC_CONTRACTOR_SUBS_CACHE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as Record<string, ContractorPortalSubmission[]>;
        const effectiveOrg = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
        const incoming: ContractorPortalSubmission[] = [];
        for (const list of Object.values(parsed || {})) {
          if (!Array.isArray(list)) continue;
          for (const sub of list) {
            if (sub && (!sub.orgId || sub.orgId === effectiveOrg)) {
              incoming.push(sub);
            }
          }
        }
        if (incoming.length > 0) {
          setContractorSubmissions((prev) => {
            const map = new Map<string, ContractorPortalSubmission>(prev.map((s) => [s.id, s]));
            for (const sub of incoming) {
              if (!map.has(sub.id)) map.set(sub.id, sub);
            }
            return Array.from(map.values()).sort((a, b) =>
              (b.submittedAt || '').localeCompare(a.submittedAt || '')
            );
          });
        }
      } catch {
        // Ignore malformed cross-tab storage payloads
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [activeCompanyId, isDemoMode]);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded'>(() =>
    isQuotaCooldownActive() ? 'quota_exceeded' : 'disconnected'
  );
  const [cloudAssetsCount, setCloudAssetsCount] = useState<number>(0);
  const [cloudContractorsCount, setCloudContractorsCount] = useState<number>(0);
  const [cloudPpmCount, setCloudPpmCount] = useState<number>(0);
  const [cloudChangeLogsCount, setCloudChangeLogsCount] = useState<number>(0);
  const [cloudPersonalJobsCount, setCloudPersonalJobsCount] = useState<number>(0);
  const [cloudUsersCount, setCloudUsersCount] = useState<number>(0);
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<Date | null>(null);
  const [isCloudSyncModalOpen, setIsCloudSyncModalOpen] = useState<boolean>(false);
  const [cloudErrorMessage, setCloudErrorMessage] = useState<string | null>(null);
  // Super Admin in-memory "Switch User" testing state (never persisted to storage)
  const [impersonatedMember, setImpersonatedMember] = useState<ManagedTeamMember | null>(null);

  // Computed count of assets currently configured with PPM schedules
  const localPpmCount = useMemo(
    () => assets.filter((a) => Boolean(a.nextServiceDate || a.ppmFrequency || a.assignedContractor)).length,
    [assets]
  );

  // Lock background window scrolling whenever ANY modal window is open while authenticated or in demo mode
  const isAnyModalOpen = Boolean(
    (user || isDemoMode) && (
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
      isPersonalJobModalOpen ||
      isEngineerMobileOpen ||
      Boolean(shareContractorTarget) ||
      isContractorReviewQueueOpen ||
      Boolean(previewContractorLink) ||
      Boolean(demoReadOnlyAction) ||
      isRequestAccessOpen
    )
  );
  useBodyScrollLock(isAnyModalOpen);

  // Identity & Multi-Tenant Role helpers
  // isRealSuperAdmin reflects the authenticated Firebase Super Admin and controls
  // tenant scope readiness and access to the Switch User testing toolbar.
  const isRealSuperAdmin = !isDemoMode && isSuperAdminUser(user);
  const activeImpersonatedMember = useMemo<ManagedTeamMember | null>(() => {
    if (!isRealSuperAdmin || !impersonatedMember) return null;
    if (impersonatedMember.companyId && impersonatedMember.companyId !== activeCompanyId) {
      return null;
    }
    const liveMatch = teamMembers.find((m) => m.id === impersonatedMember.id);
    if (liveMatch) {
      return liveMatch.status === 'suspended' ? null : liveMatch;
    }
    if (hasLoadedTeamMembersFromCloud) {
      return null;
    }
    return impersonatedMember.status === 'suspended' ? null : impersonatedMember;
  }, [isRealSuperAdmin, impersonatedMember, activeCompanyId, teamMembers, hasLoadedTeamMembersFromCloud]);
  const isImpersonating = Boolean(activeImpersonatedMember);

  const portalRole = isDemoMode
    ? 'guest'
    : activeImpersonatedMember
    ? normalizeCompanyMemberRole(activeImpersonatedMember.role)
    : getPortalAccessRole(user, userMembership);
  const isSuperAdmin = isRealSuperAdmin && !activeImpersonatedMember;
  const isAdmin = !isDemoMode && (portalRole === 'super_admin' || portalRole === 'company_admin');
  const canManageJobs =
    isDemoMode ||
    (activeImpersonatedMember
      ? portalRole === 'company_admin' || portalRole === 'manager'
      : isManagerOrAdminUser(user, userMembership));
  const canAccessBoardPack = canManageJobs || isAdmin || isDemoMode;
  const [isBoardPackOpen, setIsBoardPackOpen] = useState(false);
  const userRoleLabel = isDemoMode
    ? 'Live Sandbox'
    : activeImpersonatedMember
    ? formatCompanyMemberRoleLabel(normalizeCompanyMemberRole(activeImpersonatedMember.role))
    : getUserRoleLabel(user, userMembership);
  const currentUserDisplayName = isDemoMode
    ? DEMO_USER_DISPLAY_NAME
    : activeImpersonatedMember
    ? activeImpersonatedMember.name
    : user
    ? getUserDisplayName(user)
    : 'Estates Staff';
  const currentIdentity = isDemoMode
    ? DEMO_USER_DISPLAY_NAME
    : activeImpersonatedMember
    ? `${activeImpersonatedMember.name} (${userRoleLabel} · Super Admin Test)`
    : user
    ? getFormattedUserIdentity(user, userMembership)
    : 'Estates Staff';
  const currentEngineerActor = useMemo<EngineerActor>(() => {
    if (activeImpersonatedMember) {
      return {
        uid: activeImpersonatedMember.authUid,
        id: activeImpersonatedMember.id,
        username: activeImpersonatedMember.username,
        name: activeImpersonatedMember.name,
      };
    }
    const pinUsername = !isDemoMode && user && isPinUser(user) ? extractPinUsername(user) : null;
    const matchedMember = teamMembers.find(
      (m) =>
        (pinUsername && m.username.toLowerCase().trim() === pinUsername) ||
        m.name.toLowerCase().trim() === currentUserDisplayName.toLowerCase().trim()
    );
    return {
      uid: !isDemoMode ? user?.uid : undefined,
      id: matchedMember?.id,
      username: matchedMember?.username || pinUsername || undefined,
      name: currentUserDisplayName,
    };
  }, [activeImpersonatedMember, isDemoMode, user, teamMembers, currentUserDisplayName]);

  // Isolated owner key for Personal Jobs so Super Admin testing never alters real cloud personal jobs
  const effectivePersonalJobsOwnerUid = isDemoMode
    ? DEMO_USER_ID
    : activeImpersonatedMember
    ? `impersonated_${activeCompanyId}_${activeImpersonatedMember.id}`
    : user?.uid;

  // Active memberId used to receive manager-assigned personal jobs even before authUid is linked
  const activePersonalJobsMemberId = useMemo<string | undefined>(() => {
    if (isDemoMode) return undefined;
    if (activeImpersonatedMember) return sanitizeDocId(activeImpersonatedMember.id);
    if (
      userMembership &&
      userMembership.status === 'active' &&
      userMembership.companyId === activeCompanyId &&
      userMembership.memberId
    ) {
      return sanitizeDocId(userMembership.memberId);
    }
    return undefined;
  }, [isDemoMode, activeImpersonatedMember, userMembership, activeCompanyId]);

  // Merge stored/cloud in-house reactive jobs with any in-house-assigned callouts so
  // every internal breakdown appears in Reactive & Engineer Mobile without duplicating external contractor callouts.
  const effectiveReactiveJobs = useMemo<ReactiveBreakdownJob[]>(() => {
    const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    const externalCalloutIds = new Set<string>();
    for (const c of linkedCallouts) {
      if (!isInHouseCallout(c)) {
        externalCalloutIds.add(c.id);
      }
    }

    const inHouseNativeJobs = reactiveJobs.filter((job) => {
      if (job.escalatedCalloutId && externalCalloutIds.has(job.escalatedCalloutId)) {
        return false;
      }
      if (job.id.startsWith('callout-') && externalCalloutIds.has(job.id.slice('callout-'.length))) {
        return false;
      }
      return true;
    });

    const existingById = new Map<string, ReactiveBreakdownJob>();
    const existingByCalloutId = new Map<string, ReactiveBreakdownJob>();
    for (const job of inHouseNativeJobs) {
      existingById.set(job.id, job);
      if (job.escalatedCalloutId) {
        existingByCalloutId.set(job.escalatedCalloutId, job);
      }
    }

    const projectedFromCallouts: ReactiveBreakdownJob[] = [];
    for (const c of linkedCallouts) {
      const isInHouse =
        isInHouseCallout(c) ||
        Boolean(c.assignedEngineerId?.trim()) ||
        Boolean(c.assignedEngineerName?.trim());
      if (!isInHouse) continue;

      const syncedId = getSyncedReactiveJobIdForCallout(c.id);
      if (existingById.has(syncedId) || existingByCalloutId.has(c.id)) {
        continue;
      }

      projectedFromCallouts.push(
        buildReactiveJobFromCallout(c, targetTenantId, tenantBranding.tenantSlug, {
          teamMembers,
        })
      );
    }

    const merged = [...inHouseNativeJobs, ...projectedFromCallouts];
    const reconciled =
      teamMembers.length > 0
        ? reconcileReactiveJobEngineers(merged, teamMembers).jobs
        : merged;
    reconciled.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return reconciled;
  }, [reactiveJobs, linkedCallouts, isDemoMode, activeCompanyId, tenantBranding.tenantSlug, teamMembers]);

  const openReactiveCount = useMemo(() => {
    const openInHouse = effectiveReactiveJobs.reduce(
      (count, j) => count + (j.status !== 'completed' ? 1 : 0),
      0
    );
    const openExternal = linkedCallouts.reduce(
      (count, c) => count + (!isInHouseCallout(c) && c.status !== 'closed' ? 1 : 0),
      0
    );
    return openInHouse + openExternal;
  }, [effectiveReactiveJobs, linkedCallouts]);

  const assetsRef = useRef<AssetItem[]>(assets);
  assetsRef.current = assets;
  const contractorsRef = useRef<ContractorSupplier[]>(contractors);
  contractorsRef.current = contractors;
  const currentUserDisplayNameRef = useRef<string>(currentUserDisplayName);
  currentUserDisplayNameRef.current = currentUserDisplayName;

  const activeCompany: CompanyRecord | null = useMemo(() => {
    if (isDemoMode) {
      return {
        ...DEMO_COMPANY_RECORD,
        allowEngineerSelfAssign: demoAllowSelfAssign,
      };
    }
    const fromList = companies.find((c) => c.id === activeCompanyId);
    if (fromList) return fromList;
    if (activeCompanyRecord && activeCompanyRecord.id === activeCompanyId) {
      return activeCompanyRecord;
    }
    if (activeCompanyId === DEFAULT_COMPANY_ID && companies.length === 0) {
      return {
        id: DEFAULT_COMPANY_ID,
        name: DEFAULT_COMPANY_NAME,
        code: DEFAULT_COMPANY_CODE,
        status: 'active',
        allowEngineerSelfAssign: false,
        createdAt: new Date(0).toISOString(),
        createdBy: 'System',
      };
    }
    return null;
  }, [isDemoMode, demoAllowSelfAssign, companies, activeCompanyRecord, activeCompanyId]);

  useEffect(() => {
    setCompanyBrandingOverride(null);
  }, [activeCompanyId, isDemoMode]);

  const resolvedCompanyBranding = useMemo(
    () => resolveEffectiveCompanyBranding(activeCompany, companyBrandingOverride),
    [activeCompany, companyBrandingOverride]
  );

  useEffect(() => {
    applyCompanyBrandingCssVars(resolvedCompanyBranding);
  }, [resolvedCompanyBranding]);

  const currentTeamMemberRecord = useMemo<ManagedTeamMember | null>(() => {
    if (activeImpersonatedMember) return activeImpersonatedMember;
    if (isDemoMode) return null;
    const pinHandle = user && isPinUser(user) ? extractPinUsername(user) : null;
    return (
      teamMembers.find(
        (m) =>
          (user?.uid && m.authUid === user.uid) ||
          (pinHandle && m.username.toLowerCase().trim() === pinHandle) ||
          (userMembership?.memberId && m.id === userMembership.memberId)
      ) || null
    );
  }, [activeImpersonatedMember, isDemoMode, user, teamMembers, userMembership]);

  // Primitive-only demo preview overrides so normal authenticated updates to reactiveJobs/teamMembers
  // NEVER invalidate rbacActor or re-trigger cloud subscriptions in a feedback loop.
  const demoEngineerPreviewKey = useMemo(() => {
    if (!isDemoMode || demoRbacPreview !== 'engineer') return '';
    const m =
      teamMembers.find((item) => item.role === 'engineer') ||
      teamMembers.find((item) => item.role === 'standard') ||
      null;
    if (!m) return '';
    return JSON.stringify({
      name: m.name,
      username: m.username,
      id: m.id,
      tradeTags: m.tradeTags || [],
      siteIds: m.siteIds || [],
    });
  }, [isDemoMode, demoRbacPreview, teamMembers]);

  const demoReporterPreviewKey = useMemo(() => {
    if (
      !isDemoMode ||
      (demoRbacPreview !== 'standard_user' && demoRbacPreview !== 'client_approver')
    ) {
      return '';
    }
    const job = effectiveReactiveJobs.find((j) => Boolean(j.reporterName?.trim())) || null;
    if (!job) return '';
    return JSON.stringify({
      reporterName: job.reporterName || '',
      reporterEmail: job.reporterEmail || '',
    });
  }, [isDemoMode, demoRbacPreview, effectiveReactiveJobs]);

  // 3-Tier RBAC Actor Context (Admin | Engineer | Standard User + optional sub-role flags)
  const rbacActor = useMemo<RbacActorContext>(() => {
    const demoEngineerMember = demoEngineerPreviewKey
      ? (JSON.parse(demoEngineerPreviewKey) as {
          name?: string;
          username?: string;
          id?: string;
          tradeTags?: string[];
          siteIds?: string[];
        })
      : null;
    const demoReporterJob = demoReporterPreviewKey
      ? (JSON.parse(demoReporterPreviewKey) as {
          reporterName?: string;
          reporterEmail?: string;
        })
      : null;

    const demoRoleOverride = isDemoMode
      ? demoRbacPreview === 'engineer'
        ? {
            baseRole: 'engineer' as RbacBaseRole,
            displayName: demoEngineerMember?.name || 'Alex Morgan (Field Engineer)',
            username: demoEngineerMember?.username || 'alex.morgan',
            memberId: demoEngineerMember?.id || 'demo-eng-1',
            tradeTags:
              demoEngineerMember?.tradeTags && demoEngineerMember.tradeTags.length > 0
                ? demoEngineerMember.tradeTags
                : ['HVAC', 'Mechanical', 'Electrical', 'Plumbing'],
            siteIds: demoEngineerMember?.siteIds || [],
          }
        : demoRbacPreview === 'standard_user'
        ? {
            baseRole: 'standard_user' as RbacBaseRole,
            displayName: demoReporterJob?.reporterName || 'Sarah Jenkins (Building Occupant)',
            email: demoReporterJob?.reporterEmail || 'sarah.jenkins@jamcollege.ac.uk',
            memberId: 'demo-standard-user-1',
            isReadOnlyClientApprover: false,
          }
        : demoRbacPreview === 'client_approver'
        ? {
            baseRole: 'standard_user' as RbacBaseRole,
            displayName: demoReporterJob?.reporterName || 'Claire Davies (Client Bursar)',
            email: demoReporterJob?.reporterEmail || 'claire.davies@jamcollege.ac.uk',
            memberId: 'demo-client-approver-1',
            isReadOnlyClientApprover: true,
          }
        : null
      : null;

    return resolveRbacActor({
      rawRole: portalRole,
      isSuperAdmin,
      isDemoMode,
      uid: user?.uid,
      member: currentTeamMemberRecord,
      membership: userMembership,
      displayName: currentUserDisplayName,
      email: user?.email || undefined,
      company: activeCompany,
      demoRoleOverride,
    });
  }, [
    demoEngineerPreviewKey,
    demoReporterPreviewKey,
    isDemoMode,
    demoRbacPreview,
    portalRole,
    isSuperAdmin,
    user?.uid,
    user?.email,
    currentTeamMemberRecord,
    userMembership,
    currentUserDisplayName,
    activeCompany,
  ]);

  const rbacActorRef = useRef<RbacActorContext>(rbacActor);
  rbacActorRef.current = rbacActor;

  const rbacActorKey = useMemo(
    () =>
      [
        rbacActor.baseRole,
        rbacActor.rawRole,
        rbacActor.isSuperAdmin ? '1' : '0',
        rbacActor.isDemoMode ? '1' : '0',
        rbacActor.uid || '',
        rbacActor.memberId || '',
        rbacActor.username || '',
        rbacActor.email || '',
        rbacActor.canApprovePOs ? '1' : '0',
        rbacActor.canManageCompliance ? '1' : '0',
        rbacActor.isReadOnlyClientApprover ? '1' : '0',
        rbacActor.allowEngineerSelfAssign ? '1' : '0',
        rbacActor.tradeTags.join(','),
        rbacActor.siteIds.join(','),
      ].join('|'),
    [rbacActor]
  );

  const rbacPermissions = useMemo(() => getRbacPermissions(rbacActor), [rbacActor]);

  // Query-layer RBAC scoping & field redaction (strips internalNotes, internalMargin, costCentreNotes, supplierRawQuotes)
  const scopedAssetsForRole = useMemo(
    () => scopeAssetsForActor(assets, rbacActor),
    [assets, rbacActor]
  );
  const scopedReactiveJobsForRole = useMemo(
    () => scopeReactiveJobsForActor(effectiveReactiveJobs, rbacActor),
    [effectiveReactiveJobs, rbacActor]
  );
  const scopedPurchaseOrdersForRole = useMemo(
    () => scopePurchaseOrdersForActor(purchaseOrders, rbacActor),
    [purchaseOrders, rbacActor]
  );
  const scopedQuotesForRole = useMemo(
    () => scopeQuotesForActor(quotes, rbacActor),
    [quotes, rbacActor]
  );
  const scopedDocumentsForRole = useMemo(
    () => scopeComplianceDocumentsForActor(complianceDocuments, rbacActor),
    [complianceDocuments, rbacActor]
  );

  // Strict tenant readiness gate: prevents any non-SuperAdmin user from subscribing to or
  // briefly seeing another company's cached data before their authoritative companyId is bound.
  const isCompanyScopeReady = useMemo(() => {
    if (!user) return false;
    if (isRealSuperAdmin) return true;
    if (isPinUser(user)) {
      const pinCid = extractPinCompanyId(user);
      return Boolean(pinCid && pinCid === activeCompanyId);
    }
    return Boolean(
      hasLoadedMembership &&
        userMembership &&
        userMembership.status === 'active' &&
        userMembership.companyId === activeCompanyId
    );
  }, [user, isRealSuperAdmin, activeCompanyId, hasLoadedMembership, userMembership]);

  // Live JAM College Interactive Demo bundle & real-time showcase metrics
  // Skipped for authenticated non-demo users to avoid startup CPU work
  const needsLiveDemoPreview = !user && !isDemoMode;
  const liveDemoBundle = useMemo(
    () => (needsLiveDemoPreview ? buildGoodenoughDemoBundle(jamDemoShowcase) : null),
    [needsLiveDemoPreview, jamDemoShowcase, demoShowcaseRefreshTick]
  );
  const liveDemoPreviewCounts = useMemo(
    () => (liveDemoBundle ? computeDemoPreviewCounts(liveDemoBundle) : null),
    [liveDemoBundle]
  );

  // Fetch the latest published JAM College live showcase for unauthenticated visitors
  useEffect(() => {
    if (user || cloudSyncStatus === 'quota_exceeded') return;
    let cancelled = false;
    fetchJamCollegeLiveShowcase()
      .then((payload) => {
        if (!cancelled && payload) {
          setJamDemoShowcase(payload);
        }
      })
      .catch(() => {
        // Fall back cleanly to local JAM College cache / built-in defaults
      });
    return () => {
      cancelled = true;
    };
  }, [Boolean(user), cloudSyncStatus === 'quota_exceeded']);

  // If a visitor launches the Interactive Live Demo before the cloud showcase finishes loading,
  // seamlessly upgrade the sandbox once the full JAM College dataset arrives.
  useEffect(() => {
    if (!isDemoMode || demoEnteredWithCloudRef.current || !jamDemoShowcase) return;
    demoEnteredWithCloudRef.current = true;
    const bundle = buildGoodenoughDemoBundle(jamDemoShowcase);
    setAssets(bundle.assets);
    setContractors(bundle.contractors);
    setCallouts(bundle.callouts);
    setReactiveJobs(bundle.reactiveJobs);
    setPersonalJobs(bundle.personalJobs);
    setSessionChanges(bundle.changeLogs);
    setComplianceDocuments(bundle.documents);
    setPpmRegimes(bundle.ppmRegimes);
    setPurchaseOrders(bundle.purchaseOrders);
    setQuotes(bundle.quotes);
    setCommercialVisibilitySettings(bundle.commercialVisibilitySettings);
    setCostCodes(bundle.costCodes);
    setContractorLinks(bundle.contractorLinks);
    setContractorSubmissions(bundle.contractorSubmissions);
    setExplicitAssetGroups(bundle.explicitGroups || []);
    setAssetAliasRules(bundle.aliasRules || []);
    registerPublicContractorLinksInLocalCache(bundle.contractorLinks);
    registerPublicSubmissionsInLocalCache(bundle.contractorSubmissions);
  }, [isDemoMode, jamDemoShowcase]);

  // Hydrate secondary tenant collections immediately from scoped localStorage cache on company switch.
  // Cloud Firestore fetches are demand-gated by active module/drawer and cached via clientDataCache below
  // to avoid firing 7+ parallel Firestore reads on initial login or unrelated module loads.
  useEffect(() => {
    if (isDemoMode) return;
    setComplianceDocuments(loadLocalComplianceDocuments(activeCompanyId));
    setPpmRegimes(loadLocalPpmRegimes(activeCompanyId));
    setCustomChecklistTemplates(loadLocalChecklistTemplates(activeCompanyId));
    setPurchaseOrders(loadLocalPurchaseOrders(activeCompanyId));
    setQuotes(loadLocalQuotes(activeCompanyId));
    setCommercialVisibilitySettings(loadLocalCommercialVisibilitySettings(activeCompanyId));
    setCostCodes(loadLocalCostCodes(activeCompanyId));
    setPoApprovalThresholdGbp(loadApprovalThresholdGbp(activeCompanyId));
    setContractorLinks(loadLocalContractorLinks(activeCompanyId));
    setContractorSubmissions(loadLocalContractorSubmissions(activeCompanyId));
    setExplicitAssetGroups(loadLocalExplicitAssetGroups(activeCompanyId));
    setAssetAliasRules(loadLocalAssetGroupAliases(activeCompanyId));
  }, [activeCompanyId, isDemoMode]);

  // Mirror JAM College's complete live dataset to /public_demo_showcase/{shardId} when a JAM College admin is active
  useEffect(() => {
    if (
      !user ||
      !isAdmin ||
      isDemoMode ||
      !isCompanyScopeReady ||
      activeCompanyId !== DEFAULT_COMPANY_ID ||
      cloudSyncStatus === 'quota_exceeded' ||
      assets.length === 0
    ) {
      return;
    }
    const timer = setTimeout(() => {
      publishJamCollegeLiveShowcase({
        assets,
        contractors,
        callouts: linkedCallouts,
        changeLogs: sessionChanges,
      })
        .then((didPublish) => {
          if (didPublish) {
            setJamDemoShowcase(loadCachedJamDemoShowcase());
          }
        })
        .catch((err) => {
          if (isFirestoreQuotaError(err)) {
            setCloudSyncStatus('quota_exceeded');
            return;
          }
          console.warn('Could not sync JAM College live demo showcase:', err);
        });
    }, 2200);
    return () => clearTimeout(timer);
  }, [
    user?.uid,
    isAdmin,
    isDemoMode,
    isCompanyScopeReady,
    activeCompanyId,
    cloudSyncStatus === 'quota_exceeded',
    assets,
    contractors,
    linkedCallouts,
    sessionChanges,
  ]);

  const hydrateCompanyLocalState = useCallback((targetCompanyId: string, uid?: string | null) => {
    setActiveCompanyId(targetCompanyId);
    setActiveCompanyIdState(targetCompanyId);
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    setEditingAsset(null);
    setIsNewAssetOpen(false);
    setViewingPassportAsset(null);
    setViewingContractorPassport(null);
    setContractorToEdit(null);
    setViewingCalloutDetail(null);
    setCalloutToUpdate(null);
    setIsNewCalloutOpen(false);
    setIsPersonalJobModalOpen(false);
    setPersonalJobToEdit(null);
    setIsCloudSyncModalOpen(false);
    setIsResetConfirmOpen(false);
    setHasLoadedTeamMembersFromCloud(false);

    const hydratedAssets = loadStoredAssets(targetCompanyId);
    lastPersistedAssetsRef.current = hydratedAssets;
    setAssets(hydratedAssets);
    setContractors(loadStoredContractors(targetCompanyId));
    setCallouts(loadCalloutsFromStorage(targetCompanyId));
    setSessionChanges(loadSessionChanges(targetCompanyId));
    const hydratedMembers = loadStoredTeamMembers(targetCompanyId);
    setTeamMembers(hydratedMembers);
    setPersonalJobs(uid ? loadPersonalJobsForUser(uid, targetCompanyId) : []);
    setTenantPublicReports(loadLocalTenantPublicReports(targetCompanyId));
    setReactiveJobs(
      loadLocalReactiveJobs(targetCompanyId, {
        seedIfEmpty: targetCompanyId === DEFAULT_COMPANY_ID,
        teamMembers: hydratedMembers,
      })
    );
    setIsEngineerMobileOpen(false);
    setCalloutInitialSubTab('log');
    setCalloutInitialQrAssetId(null);

    setCloudAssetsCount(0);
    setCloudContractorsCount(0);
    setCloudPpmCount(0);
    setCloudCalloutsCount(0);
    setCloudChangeLogsCount(0);
    setCloudPersonalJobsCount(0);
    setCloudUsersCount(0);
  }, []);

  const hasAutoLandedSuperAdminRef = useRef<string | null>(null);
  const [platformBroadcasts, setPlatformBroadcasts] = useState<PlatformBroadcast[]>([]);
  const [dismissedBroadcastIds, setDismissedBroadcastIds] = useState<string[]>([]);
  const [platformGlobalSettings, setPlatformGlobalSettings] =
    useState<PlatformGlobalSettings>(DEFAULT_GLOBAL_SETTINGS);

  useEffect(() => {
    if (!user || isDemoMode) {
      setPlatformBroadcasts([]);
      setPlatformGlobalSettings(DEFAULT_GLOBAL_SETTINGS);
      return;
    }
    const unsubBroadcasts = subscribePlatformBroadcasts(setPlatformBroadcasts);
    const unsubSettings = subscribePlatformGlobalSettings(setPlatformGlobalSettings);
    return () => {
      unsubBroadcasts();
      unsubSettings();
    };
  }, [user, isDemoMode]);

  const handleSwitchCompany = useCallback(
    (nextCompanyId: string, navigateToWorkspace = true) => {
      if (!isRealSuperAdmin) return;
      setImpersonatedMember(null);
      hydrateCompanyLocalState(nextCompanyId, user?.uid);
      if (navigateToWorkspace) {
        setActiveView('home');
        const target = companies.find((c) => c.id === nextCompanyId);
        void logImpersonationAsSuperAdmin({
          phase: 'start',
          companyId: nextCompanyId,
          companyName: target?.name || nextCompanyId,
        }).catch(() => {});
      }
    },
    [isRealSuperAdmin, hydrateCompanyLocalState, user?.uid, companies]
  );

  const handleExitCompanyToSuperAdminDashboard = useCallback(() => {
    if (!isRealSuperAdmin) return;
    const prevCompany = companies.find((c) => c.id === activeCompanyId);
    const prevMember = activeImpersonatedMember;
    void logImpersonationAsSuperAdmin({
      phase: 'end',
      companyId: activeCompanyId,
      companyName: prevCompany?.name || activeCompanyId,
      impersonatedUserId: prevMember?.id || null,
      impersonatedUserName: prevMember?.name || null,
    }).catch(() => {});
    setImpersonatedMember(null);
    setSuperAdminModule('overview');
    setActiveView('companies');
  }, [isRealSuperAdmin, companies, activeCompanyId, activeImpersonatedMember]);

  // Automatically land signed-in Platform Super Admin on their Platform Control Dashboard
  useEffect(() => {
    if (!user || isDemoMode) {
      hasAutoLandedSuperAdminRef.current = null;
      return;
    }
    if (!isRealSuperAdmin) return;
    if (hasAutoLandedSuperAdminRef.current === user.uid) return;
    hasAutoLandedSuperAdminRef.current = user.uid;

    const search = typeof window !== 'undefined' ? window.location.search : '';
    const hasBillingReturn = /(?:^\?|&)billing=/.test(search);
    if (!hasBillingReturn) {
      setImpersonatedMember(null);
      setActiveView('companies');
    }
  }, [user, isDemoMode, isRealSuperAdmin]);

  // Test connection on boot
  useEffect(() => {
    testConnection().then((ok) => {
      if (!ok && isQuotaCooldownActive()) {
        setCloudSyncStatus('quota_exceeded');
        setCloudErrorMessage(
          'Free daily Firestore read quota exceeded. Cloud sync is paused and the app is running in local storage mode.'
        );
      }
    });
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = subscribeToAuth((currentUser) => {
      setUser(currentUser);
      setIsAuthChecking(false);
      if (currentUser) {
        if (isQuotaCooldownActive()) {
          setCloudSyncStatus('quota_exceeded');
        } else {
          setCloudSyncStatus('syncing');
        }
        if (isPinUser(currentUser)) {
          const pinCompanyId = extractPinCompanyId(currentUser);
          if (pinCompanyId) {
            hydrateCompanyLocalState(pinCompanyId, currentUser.uid);
          }
        }
      } else {
        // Immediately wipe in-memory tenant state on sign-out so zero records can bleed across sessions
        setImpersonatedMember(null);
        setUserMembership(null);
        setHasLoadedMembership(false);
        setActiveCompanyRecord(null);
        setCompanies([]);
        setProvisionedPinUsers([]);
        setSelectedIds([]);
        setFilters(INITIAL_FILTERS);
        const emptyAssets: AssetItem[] = [];
        lastPersistedAssetsRef.current = emptyAssets;
        setAssets(emptyAssets);
        setContractors([]);
        setCallouts([]);
        setPersonalJobs([]);
        setTeamMembers([]);
        setSessionChanges([]);
        setCloudSyncStatus('disconnected');
        setDemoShowcaseRefreshTick((n) => n + 1);
        try {
          localStorage.removeItem('estates_cafm_superadmin_companies_cache_v1');
        } catch {
          // ignore
        }
      }
    });
    return () => unsubscribe();
  }, [hydrateCompanyLocalState]);

  const hasTriggeredAutoDemoSeedRef = useRef(false);
  const hasTriggeredAutoPinSeedRef = useRef(false);
  const hasTriggeredAutoStatusSyncRef = useRef(false);

  // Super Admin: bootstrap default primary company, seed 3 sample companies once, provision PIN 123456 users, & sync companies quota-efficiently
  useEffect(() => {
    if (!user || !isRealSuperAdmin || cloudSyncStatus === 'quota_exceeded') {
      if (!isRealSuperAdmin) {
        setCompanies([]);
        setProvisionedPinUsers([]);
      }
      return;
    }
    let isUnsubscribed = false;

    const cacheCompanies = (list: CompanyRecord[]) => {
      setCompanies(list);
      try {
        localStorage.setItem('estates_cafm_superadmin_companies_cache_v1', JSON.stringify(list));
      } catch {
        // ignore storage errors
      }
    };

    ensureDefaultCompanyBootstrapped(currentIdentity)
      .then(async () => {
        if (isUnsubscribed) return;

        await migrateLegacyCompanyNamesInCloud();
        if (isUnsubscribed) return;

        if (
          !hasTriggeredAutoDemoSeedRef.current &&
          !hasLocalFlag('estates_cafm_demo_3_companies_seeded_v1')
        ) {
          hasTriggeredAutoDemoSeedRef.current = true;
          try {
            const { seedThreeDemoCompanies } = await import('./data/demoCompaniesSeeder');
            await seedThreeDemoCompanies({
              currentUser: user,
              createdByIdentity: currentIdentity,
              forceRegenerate: false,
            });
          } catch (err) {
            hasTriggeredAutoDemoSeedRef.current = false;
            if (isFirestoreQuotaError(err)) {
              if (!isUnsubscribed) setCloudSyncStatus('quota_exceeded');
              return;
            }
            console.warn('Could not auto-seed 3 sample companies:', err);
          }
        }

        if (!isUnsubscribed && !hasTriggeredAutoPinSeedRef.current) {
          hasTriggeredAutoPinSeedRef.current = true;
          try {
            const shouldProvision = !hasLocalFlag('estates_cafm_pin123456_users_seeded_v1');
            if (shouldProvision) {
              const { ensureRandomPinUserForEveryCompany } = await import('./data/demoCompaniesSeeder');
              const pinRes = await ensureRandomPinUserForEveryCompany({
                forceCreateNew: false,
              });
              if (!isUnsubscribed) {
                setProvisionedPinUsers(pinRes.users);
              }
            }
          } catch (err) {
            hasTriggeredAutoPinSeedRef.current = false;
            if (isFirestoreQuotaError(err)) {
              if (!isUnsubscribed) setCloudSyncStatus('quota_exceeded');
              return;
            }
            console.warn('Could not auto-provision PIN 123456 users per company:', err);
          }
        }

        if (!isUnsubscribed && !hasTriggeredAutoStatusSyncRef.current) {
          hasTriggeredAutoStatusSyncRef.current = true;
          try {
            const {
              hasAutoSyncedWorkingYearAllCompanies,
              syncAllCompaniesWorkingYear,
            } = await import('./utils/workingCompanyYearSync');

            if (!hasAutoSyncedWorkingYearAllCompanies()) {
              const syncRes = await syncAllCompaniesWorkingYear({
                currentUser: user,
                actorIdentity: currentIdentity,
              });
              if (!isUnsubscribed) {
                const currentCid = getActiveCompanyId();
                if (syncRes.updatedCompanyIds.includes(currentCid)) {
                  const refreshedAssets = loadStoredAssets(currentCid);
                  lastPersistedAssetsRef.current = refreshedAssets;
                  setAssets(refreshedAssets);
                  setContractors(loadStoredContractors(currentCid));
                  setCallouts(loadCalloutsFromStorage(currentCid));
                  setReactiveJobs(loadLocalReactiveJobs(currentCid));
                  setPpmRegimes(loadLocalPpmRegimes(currentCid));
                  setPurchaseOrders(loadLocalPurchaseOrders(currentCid));
                  setCostCodes(loadLocalCostCodes(currentCid));
                  setComplianceDocuments(loadLocalComplianceDocuments(currentCid));
                  setSessionChanges(loadSessionChanges(currentCid));
                }
                setDemoShowcaseRefreshTick((n) => n + 1);
              }
            }
          } catch (err) {
            hasTriggeredAutoStatusSyncRef.current = false;
            if (isFirestoreQuotaError(err)) {
              if (!isUnsubscribed) setCloudSyncStatus('quota_exceeded');
              return;
            }
            console.warn('Could not auto-sync full-year working data across all companies:', err);
          }
        }
      })
      .catch((err) => {
        if (isFirestoreQuotaError(err)) {
          if (!isUnsubscribed) {
            setCloudSyncStatus('quota_exceeded');
            setCloudErrorMessage(
              'Free daily Firestore read quota exceeded. Cloud sync is paused and the app is running in local storage mode.'
            );
          }
          return;
        }
        console.warn('Could not bootstrap default company record:', err);
      });

    // Quota optimization: one-time fetch on sign-in (never re-run bootstrap or re-read /companies on tab switches)
    fetchCompaniesOnce()
      .then((list) => {
        if (isUnsubscribed) return;
        cacheCompanies(list);
      })
      .catch((err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.warn('Firestore companies fetch error:', err);
      });

    return () => {
      isUnsubscribed = true;
    };
  }, [user?.uid, isRealSuperAdmin, cloudSyncStatus === 'quota_exceeded']);

  // Session-scoped latch for on-demand Firestore listeners keyed by (uid, activeCompanyId).
  // Prevents tearing down and re-reading entire collections every time the user switches tabs or toggles modals.
  const syncLatchScopeKey = `${user?.uid || ''}:${activeCompanyId}`;
  const [latchedSyncCollections, setLatchedSyncCollections] = useState<{
    scopeKey: string;
    companies: boolean;
    teamMembers: boolean;
    contractors: boolean;
    callouts: boolean;
    reactiveJobs: boolean;
    changeLogs: boolean;
    personalJobs: boolean;
    documents: boolean;
    ppmRegimes: boolean;
    purchaseOrders: boolean;
    contractorPortal: boolean;
  }>({
    scopeKey: '',
    companies: false,
    teamMembers: false,
    contractors: false,
    callouts: false,
    reactiveJobs: false,
    changeLogs: false,
    personalJobs: false,
    documents: false,
    ppmRegimes: false,
    purchaseOrders: false,
    contractorPortal: false,
  });

  const activeLatch =
    latchedSyncCollections.scopeKey === syncLatchScopeKey
      ? latchedSyncCollections
      : {
          scopeKey: syncLatchScopeKey,
          companies: false,
          teamMembers: false,
          contractors: false,
          callouts: false,
          reactiveJobs: false,
          changeLogs: false,
          personalJobs: false,
          documents: false,
          ppmRegimes: false,
          purchaseOrders: false,
          contractorPortal: false,
        };

  const wantCompaniesLive = Boolean(user?.uid && isRealSuperAdmin && activeView === 'companies');
  const wantTeamMembersNow = Boolean(
    user?.uid &&
      (isRealSuperAdmin ||
        activeView === 'home' ||
        activeView === 'my-jobs' ||
        activeView === 'users' ||
        activeView === 'reactive' ||
        isPersonalJobModalOpen ||
        isEngineerMobileOpen ||
        isNewCalloutOpen ||
        Boolean(calloutToUpdate) ||
        isPinUser(user))
  );
  const wantContractorsNow = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      (activeView === 'home' ||
        activeView === 'contractors' ||
        activeView === 'ppm-schedule' ||
        activeView === 'table' ||
        activeView === 'asset-360' ||
        activeView === 'board-presentations' ||
        activeView === 'data-hub' ||
        isContractorModalOpen ||
        isContractorImportModalOpen ||
        isEmergencyDirectoryOpen)
  );
  const wantCalloutsNow = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      (activeView === 'home' ||
        activeView === 'table' ||
        activeView === 'asset-360' ||
        activeView === 'ppm-schedule' ||
        activeView === 'reactive' ||
        activeView === 'callouts' ||
        activeView === 'audit-trail' ||
        activeView === 'board-presentations' ||
        activeView === 'data-hub' ||
        isEngineerMobileOpen ||
        isNewCalloutOpen ||
        Boolean(calloutToUpdate) ||
        Boolean(viewingCalloutDetail) ||
        Boolean(editingAsset) ||
        Boolean(viewingPassportAsset))
  );
  const wantReactiveJobsNow = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      !isDemoMode &&
      (activeView === 'home' ||
        activeView === 'asset-360' ||
        activeView === 'ppm-schedule' ||
        activeView === 'reactive' ||
        activeView === 'callouts' ||
        activeView === 'audit-trail' ||
        activeView === 'board-presentations' ||
        activeView === 'data-hub' ||
        activeView === 'engineer-workspace' ||
        activeView === 'standard-portal' ||
        isEngineerMobileOpen)
  );
  const wantChangeLogsNow = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      (activeView === 'changelog' || activeView === 'asset-360')
  );
  const wantPersonalJobsNow = Boolean(
    user?.uid &&
      !isImpersonating &&
      isCompanyScopeReady &&
      (activeView === 'home' || activeView === 'my-jobs' || isPersonalJobModalOpen)
  );
  const wantDocumentsNow = Boolean(
    user?.uid &&
      !isDemoMode &&
      isCompanyScopeReady &&
      (rbacPermissions.canViewComplianceVault || rbacPermissions.canViewRelevantRamsAndAttachSiteCerts) &&
      (activeView === 'document-vault' ||
        activeView === 'connected-hub' ||
        activeView === 'asset-360' ||
        activeView === 'home' ||
        activeView === 'board-presentations' ||
        activeView === 'data-hub' ||
        activeView === 'engineer-workspace' ||
        isBoardPackOpen ||
        Boolean(viewingPassportAsset) ||
        Boolean(editingAsset))
  );
  const wantPpmRegimesNow = Boolean(
    user?.uid &&
      !isDemoMode &&
      isCompanyScopeReady &&
      (rbacPermissions.canConfigurePpm || rbacPermissions.canViewAndCompleteAssignedPpm) &&
      (activeView === 'ppm-schedule' ||
        activeView === 'connected-hub' ||
        activeView === 'asset-360' ||
        activeView === 'home' ||
        activeView === 'table' ||
        activeView === 'audit-trail' ||
        activeView === 'board-presentations' ||
        activeView === 'data-hub' ||
        activeView === 'engineer-workspace' ||
        isBoardPackOpen ||
        Boolean(viewingPassportAsset) ||
        Boolean(editingAsset))
  );
  const wantPurchaseOrdersNow = Boolean(
    user?.uid &&
      !isDemoMode &&
      isCompanyScopeReady &&
      (rbacPermissions.canManageContractorsAndCommercial ||
        rbacPermissions.canApprovePOs ||
        rbacPermissions.canViewReadOnlyClientCommercial) &&
      (activeView === 'job-costing' ||
        activeView === 'connected-hub' ||
        activeView === 'asset-360' ||
        activeView === 'contractors' ||
        activeView === 'reactive' ||
        activeView === 'ppm-schedule' ||
        activeView === 'board-presentations' ||
        activeView === 'data-hub' ||
        (activeView === 'standard-portal' && rbacPermissions.canViewReadOnlyClientCommercial) ||
        isBoardPackOpen ||
        isPurchaseOrderModalOpen ||
        Boolean(editingPurchaseOrder) ||
        isContractorReviewQueueOpen ||
        Boolean(viewingPassportAsset) ||
        Boolean(viewingContractorPassport) ||
        Boolean(viewingCalloutDetail))
  );
  const wantContractorPortalNow = Boolean(
    user?.uid &&
      !isDemoMode &&
      isCompanyScopeReady &&
      rbacPermissions.canManageContractorsAndCommercial &&
      (activeView === 'contractors' ||
        activeView === 'connected-hub' ||
        activeView === 'reactive' ||
        activeView === 'ppm-schedule' ||
        activeView === 'job-costing' ||
        isContractorReviewQueueOpen ||
        Boolean(shareContractorTarget) ||
        Boolean(previewContractorLink))
  );

  useEffect(() => {
    setLatchedSyncCollections((prev) => {
      const base =
        prev.scopeKey === syncLatchScopeKey
          ? prev
          : {
              scopeKey: syncLatchScopeKey,
              companies: false,
              teamMembers: false,
              contractors: false,
              callouts: false,
              reactiveJobs: false,
              changeLogs: false,
              personalJobs: false,
              documents: false,
              ppmRegimes: false,
              purchaseOrders: false,
              contractorPortal: false,
            };
      const next = {
        scopeKey: syncLatchScopeKey,
        companies: base.companies || wantCompaniesLive,
        teamMembers: base.teamMembers || wantTeamMembersNow,
        contractors: base.contractors || wantContractorsNow,
        callouts: base.callouts || wantCalloutsNow,
        reactiveJobs: base.reactiveJobs || wantReactiveJobsNow,
        changeLogs: base.changeLogs || wantChangeLogsNow,
        personalJobs: base.personalJobs || wantPersonalJobsNow,
        documents: base.documents || wantDocumentsNow,
        ppmRegimes: base.ppmRegimes || wantPpmRegimesNow,
        purchaseOrders: base.purchaseOrders || wantPurchaseOrdersNow,
        contractorPortal: base.contractorPortal || wantContractorPortalNow,
      };
      if (
        prev.scopeKey === next.scopeKey &&
        prev.companies === next.companies &&
        prev.teamMembers === next.teamMembers &&
        prev.contractors === next.contractors &&
        prev.callouts === next.callouts &&
        prev.reactiveJobs === next.reactiveJobs &&
        prev.changeLogs === next.changeLogs &&
        prev.personalJobs === next.personalJobs &&
        prev.documents === next.documents &&
        prev.ppmRegimes === next.ppmRegimes &&
        prev.purchaseOrders === next.purchaseOrders &&
        prev.contractorPortal === next.contractorPortal
      ) {
        return prev;
      }
      return next;
    });
  }, [
    syncLatchScopeKey,
    wantCompaniesLive,
    wantTeamMembersNow,
    wantContractorsNow,
    wantCalloutsNow,
    wantReactiveJobsNow,
    wantChangeLogsNow,
    wantPersonalJobsNow,
    wantDocumentsNow,
    wantPpmRegimesNow,
    wantPurchaseOrdersNow,
    wantContractorPortalNow,
  ]);

  // Demand-gated, SWR-cached Compliance Documents cloud fetch (RBAC query-layer scoped)
  const shouldFetchDocuments = Boolean(
    !isDemoMode &&
      user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.documents || wantDocumentsNow)
  );
  useEffect(() => {
    if (!shouldFetchDocuments) return;
    let cancelled = false;
    const targetCompanyId = activeCompanyId;
    const actorSnapshot = rbacActorRef.current;
    fetchWithCache(
      makeTenantCacheKey(targetCompanyId, `compliance_documents_${actorSnapshot.baseRole}`),
      () => fetchAllCompanyDocuments(targetCompanyId, actorSnapshot),
      { ttlMs: DEFAULT_COLLECTION_TTL_MS }
    )
      .then((docs) => {
        if (!cancelled) {
          setComplianceDocuments(docs);
        }
      })
      .catch((err) => {
        console.warn('Could not fetch compliance documents:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchDocuments, activeCompanyId, rbacActorKey]);

  // Demand-gated, SWR-cached Multi-Frequency PPM Regimes & Checklist Templates cloud fetch
  const shouldFetchPpmRegimes = Boolean(
    !isDemoMode &&
      user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.ppmRegimes || wantPpmRegimesNow)
  );
  useEffect(() => {
    if (!shouldFetchPpmRegimes) return;
    let cancelled = false;
    const targetCompanyId = activeCompanyId;
    Promise.all([
      fetchWithCache(
        makeTenantCacheKey(targetCompanyId, 'ppm_regimes'),
        () => fetchAllCompanyPpmRegimes(targetCompanyId),
        { ttlMs: DEFAULT_COLLECTION_TTL_MS }
      ),
      fetchWithCache(
        makeTenantCacheKey(targetCompanyId, 'checklist_templates'),
        () => fetchAllCompanyChecklistTemplates(targetCompanyId),
        { ttlMs: REFERENCE_COLLECTION_TTL_MS }
      ),
    ])
      .then(([regimes, templates]) => {
        if (!cancelled) {
          setPpmRegimes(regimes);
          setCustomChecklistTemplates(templates);
        }
      })
      .catch((err) => {
        console.warn('Could not fetch PPM regimes / checklist templates:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchPpmRegimes, activeCompanyId]);

  // Demand-gated, SWR-cached Purchase Orders & Cost Codes cloud fetch (RBAC query-layer redacted)
  const shouldFetchPurchaseOrders = Boolean(
    !isDemoMode &&
      user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.purchaseOrders || wantPurchaseOrdersNow)
  );
  useEffect(() => {
    if (!shouldFetchPurchaseOrders) return;
    let cancelled = false;
    const targetCompanyId = activeCompanyId;
    const actorSnapshot = rbacActorRef.current;
    const commercialScopeTag = `${actorSnapshot.baseRole}_${actorSnapshot.isReadOnlyClientApprover ? 'client' : 'std'}_${actorSnapshot.canApprovePOs ? 'po' : 'nopo'}`;
    Promise.all([
      fetchWithCache(
        makeTenantCacheKey(targetCompanyId, `purchase_orders_${commercialScopeTag}`),
        () => fetchAllCompanyPurchaseOrders(targetCompanyId, actorSnapshot),
        { ttlMs: DEFAULT_COLLECTION_TTL_MS }
      ),
      fetchWithCache(
        makeTenantCacheKey(targetCompanyId, 'cost_codes'),
        () => fetchAllCompanyCostCodes(targetCompanyId),
        { ttlMs: REFERENCE_COLLECTION_TTL_MS }
      ),
      fetchWithCache(
        makeTenantCacheKey(targetCompanyId, `quotes_and_visibility_${commercialScopeTag}`),
        () => fetchAllCompanyQuotesAndSettings(targetCompanyId, actorSnapshot),
        { ttlMs: DEFAULT_COLLECTION_TTL_MS }
      ),
    ])
      .then(([pos, codes, quotesBundle]) => {
        if (!cancelled) {
          setPurchaseOrders(pos);
          setCostCodes(codes);
          setQuotes(quotesBundle.quotes);
          setCommercialVisibilitySettings(quotesBundle.visibilitySettings);
        }
      })
      .catch((err) => {
        console.warn('Could not fetch purchase orders / quotes / cost codes:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchPurchaseOrders, activeCompanyId, rbacActorKey]);

  // Cached cloud fetch for Explicit Asset Groups (`asset_groups`) & Smart Name Alias Rules
  useEffect(() => {
    if (isDemoMode || !user?.uid || !isCompanyScopeReady || cloudSyncStatus === 'quota_exceeded') {
      return;
    }
    let cancelled = false;
    const targetCompanyId = activeCompanyId;
    fetchWithCache(
      makeTenantCacheKey(targetCompanyId, 'asset_groups_and_aliases'),
      () => fetchAllCompanyAssetGroupsAndAliases(targetCompanyId),
      { ttlMs: REFERENCE_COLLECTION_TTL_MS }
    )
      .then((res) => {
        if (!cancelled) {
          setExplicitAssetGroups(res.explicitGroups);
          setAssetAliasRules(res.aliasRules);
        }
      })
      .catch((err) => {
        console.warn('Could not fetch asset groups / alias rules:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemoMode, user?.uid, isCompanyScopeReady, cloudSyncStatus === 'quota_exceeded', activeCompanyId]);

  // Demand-gated, SWR-cached Magic-Link Contractor Portal links & submissions cloud fetch
  const shouldFetchContractorPortal = Boolean(
    !isDemoMode &&
      user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.contractorPortal || wantContractorPortalNow)
  );
  useEffect(() => {
    if (!shouldFetchContractorPortal) return;
    let cancelled = false;
    const targetCompanyId = activeCompanyId;
    fetchWithCache(
      makeTenantCacheKey(targetCompanyId, 'contractor_portal_links_submissions'),
      () => fetchAllCompanyContractorLinksAndSubmissions(targetCompanyId),
      { ttlMs: DEFAULT_COLLECTION_TTL_MS }
    )
      .then(({ links, submissions }) => {
        if (!cancelled) {
          setContractorLinks(links);
          setContractorSubmissions(submissions);
        }
      })
      .catch((err) => {
        console.warn('Could not fetch contractor magic links / submissions:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchContractorPortal, activeCompanyId]);

  // Super Admin live /companies listener (latched once Companies tab is visited so tab-switching never re-reads)
  const shouldSyncCompaniesLive = Boolean(
    user?.uid &&
      isRealSuperAdmin &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.companies || wantCompaniesLive)
  );

  useEffect(() => {
    if (!shouldSyncCompaniesLive) return;
    let isUnsubscribed = false;

    const unsubCompanies = subscribeToCompanies(
      (list) => {
        if (isUnsubscribed) return;
        setCompanies(list);
        try {
          localStorage.setItem('estates_cafm_superadmin_companies_cache_v1', JSON.stringify(list));
        } catch {
          // ignore storage errors
        }
      },
      (err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.warn('Firestore companies subscription error:', err);
      }
    );

    return () => {
      isUnsubscribed = true;
      unsubCompanies();
    };
  }, [shouldSyncCompaniesLive]);

  // Single-Session ("One Device at a Time") real-time enforcement across all signed-in accounts
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || isDemoMode || cloudSyncStatus === 'quota_exceeded') return;

    let cancelled = false;
    let isDisplacing = false;
    let unsubscribe: (() => void) | null = null;

    const startSessionGuard = async () => {
      // Wait for any login-time session claim to complete so we never race our own write
      await waitForPendingSessionClaim(uid);
      if (cancelled) return;

      // Legacy already-signed-in browsers upgrading to this feature claim a session ID once
      if (!getStoredSessionId(uid)) {
        await claimActiveUserSession(uid);
        if (cancelled) return;
      }

      unsubscribe = subscribeToActiveUserSession(
        uid,
        (update) => {
          if (cancelled || isDisplacing || hasPendingSessionClaim(uid)) return;
          const localSessionId = getStoredSessionId(uid);
          const decision = evaluateSessionSnapshot({
            localSessionId,
            remoteSession: update.session,
            fromCache: update.fromCache,
            hasPendingWrites: update.hasPendingWrites,
          });

          if (decision.action === 'claim') {
            claimActiveUserSession(uid, localSessionId || undefined).catch(() => {});
            return;
          }

          if (decision.action === 'displaced') {
            isDisplacing = true;
            const notice = buildSessionDisplacedMessage(
              decision.displacedByDevice,
              decision.displacedAt
            );
            logoutUser({ skipCloudRelease: true })
              .catch(() => {})
              .finally(() => {
                setImpersonatedMember(null);
                setUser(null);
                setUserMembership(null);
                setPersonalJobs([]);
                setActiveView('table');
                setPreAuthView('login');
                setCloudSyncStatus('disconnected');
                setAccessRevokedMessage(notice);
              });
          }
        },
        (err) => {
          if (!cancelled) {
            console.warn('Firestore active_session subscription error:', err);
          }
        }
      );
    };

    startSessionGuard();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [user?.uid, isDemoMode, cloudSyncStatus === 'quota_exceeded']);

  // Non-Super-Admin users: subscribe to /user_memberships/{uid} & lock strictly to their assigned company
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || isRealSuperAdmin || cloudSyncStatus === 'quota_exceeded') {
      if (isRealSuperAdmin) {
        setUserMembership(null);
        setHasLoadedMembership(true);
      }
      return;
    }

    let isUnsubscribed = false;
    setHasLoadedMembership(false);

    const unsubMembership = subscribeToUserMembership(
      uid,
      (membership) => {
        if (isUnsubscribed) return;
        setUserMembership(membership);
        setHasLoadedMembership(true);

        if (membership) {
          if (membership.status === 'revoked') {
            logoutUser()
              .catch(() => {})
              .finally(() => {
                setUser(null);
                setUserMembership(null);
                setPersonalJobs([]);
                setActiveView('table');
                setCloudSyncStatus('disconnected');
                setAccessRevokedMessage(
                  'Your company access has been revoked by an administrator. Contact your Company Administrator if you still need access.'
                );
              });
            return;
          }

          if (membership.companyId && membership.companyId !== activeCompanyId) {
            hydrateCompanyLocalState(membership.companyId, uid);
          }
        }
      },
      (err) => {
        if (isUnsubscribed) return;
        setHasLoadedMembership(true);
        console.warn('Firestore user_memberships subscription error:', err);
      }
    );

    return () => {
      isUnsubscribed = true;
      unsubMembership();
    };
  }, [user?.uid, isRealSuperAdmin, activeCompanyId, hydrateCompanyLocalState, cloudSyncStatus === 'quota_exceeded']);

  // Subscribe in real time to active company metadata & live Stripe subscription status
  useEffect(() => {
    if (!user || isDemoMode || !activeCompanyId || cloudSyncStatus === 'quota_exceeded') return;
    let isUnsubscribed = false;

    const unsubCompany = subscribeToCompanyById(
      activeCompanyId,
      (record) => {
        if (isUnsubscribed || !record) return;
        setActiveCompanyRecord(record);
        if (isRealSuperAdmin) {
          setCompanies((prev) =>
            prev.some((c) => c.id === record.id)
              ? prev.map((c) => (c.id === record.id ? record : c))
              : prev
          );
        } else if (record.status === 'suspended') {
          logoutUser()
            .catch(() => {})
            .finally(() => {
              setUser(null);
              setUserMembership(null);
              setPersonalJobs([]);
              setActiveView('table');
              setCloudSyncStatus('disconnected');
              setAccessRevokedMessage(
                `The "${record.name}" workspace is currently suspended. Please contact your platform administrator.`
              );
            });
        }
      },
      (err) => {
        if (!isUnsubscribed) {
          console.warn('Could not subscribe to active company metadata:', err);
        }
      }
    );

    return () => {
      isUnsubscribed = true;
      unsubCompany();
    };
  }, [user?.uid, isDemoMode, isRealSuperAdmin, activeCompanyId, cloudSyncStatus === 'quota_exceeded']);

  // Automatically navigate back to Users & Billing when returning from Stripe Checkout or Billing Portal
  useEffect(() => {
    if (!user || isDemoMode || !isAdmin || typeof window === 'undefined') return;
    const ret = parseBillingReturnFromSearch(window.location.search);
    if (!ret) return;
    if (ret.companyId && isRealSuperAdmin && ret.companyId !== activeCompanyId) {
      hydrateCompanyLocalState(ret.companyId, user.uid);
    }
    setActiveView('users');
  }, [user?.uid, isDemoMode, isAdmin, isRealSuperAdmin, activeCompanyId, hydrateCompanyLocalState]);

  // On-demand Team Members roster subscription (latched per company session to avoid tab-switch re-reads)
  const shouldSyncTeamMembers = Boolean(
    user?.uid &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.teamMembers || wantTeamMembersNow)
  );

  useEffect(() => {
    if (!shouldSyncTeamMembers) return;

    let isUnsubscribed = false;
    let hasAttemptedInitialSeed = false;
    const targetCompanyId = activeCompanyId;

    const unsubTeamMembers = subscribeToTeamMembers(
      (cloudMembers) => {
        if (isUnsubscribed) return;
        setCloudUsersCount(cloudMembers.length);

        if (cloudMembers.length > 0) {
          setTeamMembersRosterCleared(false, targetCompanyId);
          const sorted = sortTeamMembers(cloudMembers);
          setTeamMembers(sorted);
          saveTeamMembersToStorage(sorted, targetCompanyId);
          setHasLoadedTeamMembersFromCloud(true);
          return;
        }

        // For non-default companies, empty roster means zero users (never seed Goodenough defaults)
        if (targetCompanyId !== DEFAULT_COMPANY_ID) {
          setTeamMembers([]);
          saveTeamMembersToStorage([], targetCompanyId);
          setHasLoadedTeamMembersFromCloud(true);
          return;
        }

        // Default primary company: respect explicit cleared flag
        if (isTeamMembersRosterCleared(targetCompanyId)) {
          setTeamMembers([]);
          saveTeamMembersToStorage([], targetCompanyId);
          setHasLoadedTeamMembersFromCloud(true);
          return;
        }

        // First-time Admin sign-in on primary company: seed baseline team members
        if (user && isAdmin && !hasAttemptedInitialSeed) {
          hasAttemptedInitialSeed = true;
          const defaults = sortTeamMembers(
            DEFAULT_MANAGED_TEAM_MEMBERS.map((m) => ({ ...m, companyId: DEFAULT_COMPANY_ID }))
          );
          setTeamMembers(defaults);
          saveTeamMembersToStorage(defaults, targetCompanyId);
          setHasLoadedTeamMembersFromCloud(true);
          seedTeamMembersToCloud(defaults, targetCompanyId).catch((err) => {
            console.warn('Could not auto-seed baseline team members to Firestore:', err);
          });
          return;
        }

        const fallback = sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS);
        setTeamMembers(fallback);
        saveTeamMembersToStorage(fallback, targetCompanyId);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.warn('Firestore team_members subscription error:', err);
      },
      targetCompanyId
    );

    return () => {
      isUnsubscribed = true;
      unsubTeamMembers();
    };
  }, [shouldSyncTeamMembers, isAdmin, activeCompanyId]);

  // One-time auto-provisioning of default blueprint engineers into Authorized Company Users
  // when a known company workspace (JAM College or seeded demo companies) currently has zero
  // active engineer-role accounts in Firestore. Respects explicit clears and runs at most once per company.
  const autoProvisionedEngineersRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (
      !user ||
      !isAdmin ||
      !isCompanyScopeReady ||
      !hasLoadedTeamMembersFromCloud ||
      isDemoMode ||
      cloudSyncStatus === 'quota_exceeded'
    ) {
      return;
    }
    const targetCompanyId = activeCompanyId;
    if (isTeamMembersRosterCleared(targetCompanyId)) return;
    if (autoProvisionedEngineersRef.current.has(targetCompanyId)) return;

    const provisionFlagKey = `estates_cafm_engineers_provisioned_v1_${targetCompanyId}`;
    const hasActiveEngineer = teamMembers.some(
      (m) => m.role === 'engineer' && m.status !== 'suspended'
    );
    if (hasActiveEngineer) {
      autoProvisionedEngineersRef.current.add(targetCompanyId);
      return;
    }

    if (hasLocalFlag(provisionFlagKey)) {
      autoProvisionedEngineersRef.current.add(targetCompanyId);
      return;
    }

    const blueprintEngineers = getDefaultEngineersForCompany(targetCompanyId, currentIdentity);
    if (blueprintEngineers.length === 0) {
      autoProvisionedEngineersRef.current.add(targetCompanyId);
      return;
    }

    const existingHandles = new Set(
      teamMembers.map((m) => m.username.toLowerCase().trim())
    );
    const missingEngineers = blueprintEngineers.filter(
      (m) => !existingHandles.has(m.username.toLowerCase().trim())
    );

    autoProvisionedEngineersRef.current.add(targetCompanyId);
    setLocalFlag(provisionFlagKey);

    if (missingEngineers.length === 0) return;

    const merged = sortTeamMembers([...teamMembers, ...missingEngineers]);
    setTeamMembers(merged);
    saveTeamMembersToStorage(merged, targetCompanyId);
    seedTeamMembersToCloud(missingEngineers, targetCompanyId).catch((err) => {
      console.warn('Could not auto-provision company engineers to Firestore:', err);
    });
  }, [
    user?.uid,
    isAdmin,
    isCompanyScopeReady,
    hasLoadedTeamMembersFromCloud,
    isDemoMode,
    cloudSyncStatus === 'quota_exceeded',
    activeCompanyId,
    teamMembers,
    currentIdentity,
  ]);

  // Silently ensure Super Admin's matching team_members entry carries their Google authUid so
  // managers assigning a job to them deliver straight to their My Jobs board.
  const linkedSuperAdminAuthUidRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (
      !isRealSuperAdmin ||
      !user?.uid ||
      isDemoMode ||
      !hasLoadedTeamMembersFromCloud ||
      cloudSyncStatus === 'quota_exceeded'
    ) {
      return;
    }
    const linkKey = `${activeCompanyId}:${user.uid}`;
    if (linkedSuperAdminAuthUidRef.current.has(linkKey)) return;

    const userEmail = (user.email || '').trim().toLowerCase();
    const displayNameLower = currentUserDisplayName.trim().toLowerCase();
    const matched = teamMembers.find(
      (m) =>
        (userEmail && m.email?.trim().toLowerCase() === userEmail) ||
        (displayNameLower && m.name.trim().toLowerCase() === displayNameLower)
    );
    if (!matched) return;
    linkedSuperAdminAuthUidRef.current.add(linkKey);
    if (matched.authUid === user.uid) return;

    const updatedMember: ManagedTeamMember = {
      ...matched,
      authUid: user.uid,
      email: matched.email || user.email || undefined,
      updatedAt: new Date().toISOString(),
    };
    saveTeamMemberToCloud(updatedMember, activeCompanyId).catch((err) => {
      console.warn('Could not link Super Admin authUid on team member record:', err);
    });
  }, [
    isRealSuperAdmin,
    user?.uid,
    user?.email,
    isDemoMode,
    hasLoadedTeamMembersFromCloud,
    cloudSyncStatus === 'quota_exceeded',
    activeCompanyId,
    teamMembers,
    currentUserDisplayName,
  ]);

  // Enforce 3-tier RBAC route guards, self-heal legacy PIN membership on default company, and live access revocation
  useEffect(() => {
    const guarded = resolveGuardedView(activeView, rbacActor);
    if (guarded.redirected && guarded.view !== activeView) {
      setActiveView(guarded.view);
      setRbacRedirectNotice(
        `Redirected to ${
          guarded.view === 'standard-portal'
            ? 'Self-Service Portal'
            : guarded.view === 'engineer-workspace'
            ? 'Engineer Workspace'
            : 'Workspace Home'
        } — "${guarded.deniedView}" is restricted for ${formatRbacBaseRoleLabel(rbacActor.baseRole)} access.`
      );
    }

    if (!user || !isPinUser(user) || !hasLoadedTeamMembersFromCloud) {
      return;
    }

    const pinHandle = extractPinUsername(user);
    if (!pinHandle) return;

    const matchedMember = teamMembers.find(
      (m) => m.username.toLowerCase().trim() === pinHandle && m.status !== 'suspended'
    );

    if (!matchedMember) {
      logoutUser()
        .catch((err) => console.warn('Auto sign-out for removed user failed:', err))
        .finally(() => {
          setUser(null);
          setUserMembership(null);
          setPersonalJobs([]);
          setIsPersonalJobModalOpen(false);
          setPersonalJobToEdit(null);
          setActiveView('table');
          setCloudSyncStatus('disconnected');
          setAccessRevokedMessage(
            'Your user access has been removed from this company workspace. Contact your Company Administrator if you still need access.'
          );
        });
      return;
    }

    // Auto-heal missing /user_memberships/{uid} for already-signed-in legacy PIN sessions
    if (hasLoadedMembership && !userMembership) {
      ensurePinUserMembership(user, matchedMember, activeCompanyId)
        .then((created) => setUserMembership(created))
        .catch((err) => console.warn('Could not initialize user membership:', err));
    }
  }, [
    user,
    isAdmin,
    isSuperAdmin,
    rbacActorKey,
    teamMembers,
    hasLoadedTeamMembersFromCloud,
    hasLoadedMembership,
    userMembership,
    activeCompanyId,
    activeView,
  ]);

  useEffect(() => {
    if (!rbacRedirectNotice) return;
    const timer = window.setTimeout(() => setRbacRedirectNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [rbacRedirectNotice]);

  // 1. Core Asset Register real-time listener (active whenever signed in & tenant-verified, scoped to activeCompanyId)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || !isCompanyScopeReady || cloudSyncStatus === 'quota_exceeded') return;

    const targetCompanyId = activeCompanyId;
    setCloudSyncStatus('syncing');
    let isUnsubscribed = false;

    const unsubAssets = subscribeToAssets(
      (cloudAssets) => {
        if (isUnsubscribed) return;
        setCloudAssetsCount(cloudAssets.length);
        setLastCloudSyncTime(new Date());
        setCloudSyncStatus('connected');
        setCloudErrorMessage(null);

        if (isCloudPurgeInProgress(targetCompanyId)) {
          return;
        }

        if (cloudAssets.length > 0) {
          clearPurgedSentinel(targetCompanyId);
          lastPersistedAssetsRef.current = cloudAssets;
          setAssets(cloudAssets);
          saveAssetsToStorage(cloudAssets, targetCompanyId);
        } else {
          const emptyAssets: AssetItem[] = [];
          lastPersistedAssetsRef.current = emptyAssets;
          setAssets(emptyAssets);
          saveAssetsToStorage(emptyAssets, targetCompanyId);
        }
      },
      (err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          setCloudErrorMessage(
            'Free daily Firestore read quota exceeded. Cloud sync is paused and the app is operating smoothly in local storage mode.'
          );
          return;
        }
        console.error('Firestore assets subscription error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err.message);
      },
      targetCompanyId
    );

    return () => {
      isUnsubscribed = true;
      unsubAssets();
    };
  }, [user?.uid, isCompanyScopeReady, activeCompanyId, cloudSyncStatus === 'quota_exceeded']);

  // 2. On-demand Contractors one-off read (SWR-cached 2m per tenant; reference directory doesn't require a live onSnapshot listener)
  const shouldSyncContractors = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.contractors || wantContractorsNow)
  );

  useEffect(() => {
    if (!shouldSyncContractors) return;
    let isCancelled = false;
    const targetCompanyId = activeCompanyId;

    fetchWithCache(
      makeTenantCacheKey(targetCompanyId, 'contractors'),
      () => fetchContractorsFromCloud(targetCompanyId),
      { ttlMs: REFERENCE_COLLECTION_TTL_MS }
    )
      .then((cloudContractors) => {
        if (isCancelled) return;
        setCloudContractorsCount(cloudContractors.length);

        if (isCloudPurgeInProgress()) {
          return;
        }

        if (cloudContractors.length > 0) {
          clearPurgedSentinel(targetCompanyId);
          setContractors(cloudContractors);
          saveContractorsToStorage(cloudContractors, targetCompanyId);
        } else {
          setContractors([]);
          saveContractorsToStorage([], targetCompanyId);
        }
      })
      .catch((err) => {
        if (isCancelled) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          setCloudErrorMessage(
            'Free daily Firestore read quota exceeded. Cloud sync is paused and the app is operating smoothly in local storage mode.'
          );
          return;
        }
        console.error('Firestore contractors fetch error:', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [shouldSyncContractors, activeCompanyId]);

  // 3. On-demand Callouts listener (latched per company session to avoid tab-switch re-reads)
  const shouldSyncCallouts = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.callouts || wantCalloutsNow)
  );

  useEffect(() => {
    if (!shouldSyncCallouts) return;
    let isUnsubscribed = false;
    const targetCompanyId = activeCompanyId;

    const unsubCallouts = subscribeToCallouts(
      (cloudCallouts) => {
        if (isUnsubscribed) return;
        setCloudCalloutsCount(cloudCallouts.length);

        if (isCloudPurgeInProgress()) {
          return;
        }

        if (cloudCallouts.length > 0) {
          clearPurgedSentinel(targetCompanyId);
          const { migrated } = migrateCalloutDatesAwayFromNovDec(cloudCallouts);
          setCallouts(migrated);
          saveCalloutsToStorage(migrated, targetCompanyId);
        } else {
          setCallouts([]);
          saveCalloutsToStorage([], targetCompanyId);
        }
      },
      (err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          setCloudErrorMessage(
            'Free daily Firestore read quota exceeded. Cloud sync is paused and the app is operating smoothly in local storage mode.'
          );
          return;
        }
        console.error('Firestore callouts subscription error:', err);
      },
      targetCompanyId
    );

    return () => {
      isUnsubscribed = true;
      unsubCallouts();
    };
  }, [shouldSyncCallouts, activeCompanyId]);

  // 3b. On-demand Reactive / Breakdown Jobs listener (latched per company session to avoid tab-switch re-reads)
  const shouldSyncReactiveJobs = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      !isDemoMode &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.reactiveJobs || wantReactiveJobsNow)
  );

  useEffect(() => {
    if (!shouldSyncReactiveJobs) return;
    let isUnsubscribed = false;
    const targetCompanyId = activeCompanyId;

    const unsubReactive = subscribeTenantReactiveJobs(
      targetCompanyId,
      (cloudJobs) => {
        if (isUnsubscribed) return;
        if (isCloudPurgeInProgress()) return;
        if (cloudJobs.length > 0) {
          setReactiveJobs(cloudJobs);
        } else if (targetCompanyId === DEFAULT_COMPANY_ID) {
          setReactiveJobs((prev) =>
            prev.length > 0
              ? prev
              : loadLocalReactiveJobs(targetCompanyId, {
                  seedIfEmpty: true,
                  teamMembers,
                })
          );
        } else {
          setReactiveJobs((prev) => (prev.length > 0 ? prev : []));
        }
      },
      (err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.warn('Firestore reactive_jobs subscription error:', err);
      },
      rbacActorRef.current
    );

    return () => {
      isUnsubscribed = true;
      unsubReactive();
    };
  }, [shouldSyncReactiveJobs, activeCompanyId, rbacActorKey]);

  // Reconcile persisted reactive_jobs whenever any job is assigned to an engineer not listed
  // under the company's Authorized Company Users, reassigning cleanly to listed company engineers
  // and persisting updates back to Firestore once without write loops.
  const lastReconciledReactiveSigRef = useRef<string>('');
  useEffect(() => {
    if (
      !isCompanyScopeReady ||
      !hasLoadedTeamMembersFromCloud ||
      isDemoMode ||
      teamMembers.length === 0 ||
      reactiveJobs.length === 0
    ) {
      return;
    }

    // If blueprint engineers are still about to be auto-provisioned for this company, wait a tick
    const pendingEngineerProvision =
      Boolean(user && isAdmin && cloudSyncStatus !== 'quota_exceeded') &&
      !isTeamMembersRosterCleared(activeCompanyId) &&
      !autoProvisionedEngineersRef.current.has(activeCompanyId) &&
      !teamMembers.some((m) => m.role === 'engineer' && m.status !== 'suspended') &&
      getDefaultEngineersForCompany(activeCompanyId).length > 0;
    if (pendingEngineerProvision) return;

    const result = reconcileReactiveJobEngineers(reactiveJobs, teamMembers);
    if (!result.hasChanges) return;

    const sig = `${activeCompanyId}:${result.changedJobs
      .map((j) => `${j.id}=${j.assignedEngineerId || 'none'}`)
      .sort()
      .join('|')}`;
    if (lastReconciledReactiveSigRef.current === sig) return;
    lastReconciledReactiveSigRef.current = sig;

    setReactiveJobs(result.jobs);
    saveLocalReactiveJobs(activeCompanyId, result.jobs);

    if (user && cloudSyncStatus !== 'quota_exceeded') {
      persistReconciledReactiveJobsToCloud(activeCompanyId, result.changedJobs, {
        canManageCompleted: canManageJobs,
      }).catch((err) => {
        console.warn('Could not persist reconciled reactive job engineers to Firestore:', err);
      });
    }
  }, [
    isCompanyScopeReady,
    hasLoadedTeamMembersFromCloud,
    isDemoMode,
    activeCompanyId,
    teamMembers,
    reactiveJobs,
    user,
    isAdmin,
    canManageJobs,
    cloudSyncStatus,
  ]);

  // 4. On-demand Change Log one-off read (bounded to 150 most recent records, SWR-cached 60s per tenant;
  // live local writes are immediately ingested via the session-change custom event listener below)
  const shouldSyncChangeLogs = Boolean(
    user?.uid &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.changeLogs || wantChangeLogsNow)
  );

  useEffect(() => {
    if (!shouldSyncChangeLogs) return;
    let isCancelled = false;
    const targetCompanyId = activeCompanyId;

    fetchWithCache(
      makeTenantCacheKey(targetCompanyId, 'change_logs:150'),
      () => fetchChangeLogsFromCloud(targetCompanyId, 150),
      { ttlMs: DEFAULT_COLLECTION_TTL_MS }
    )
      .then((cloudLogs) => {
        if (isCancelled) return;
        setCloudChangeLogsCount(cloudLogs.length);

        if (isCloudPurgeInProgress()) {
          return;
        }

        if (cloudLogs.length > 0) {
          clearPurgedSentinel(targetCompanyId);
        }
        const localLogs = loadSessionChanges(targetCompanyId);
        const merged = mergeAndSortChangeLogs(cloudLogs, localLogs, targetCompanyId);
        setSessionChanges(merged);
        saveSessionChanges(merged, targetCompanyId);
      })
      .catch((err) => {
        if (isCancelled) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          setCloudErrorMessage(
            'Free daily Firestore read quota exceeded. Cloud sync is paused and the app is operating smoothly in local storage mode.'
          );
          return;
        }
        console.error('Firestore change log fetch error:', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [shouldSyncChangeLogs, activeCompanyId]);

  // Automatically ingest change log entries recorded from any child component/module,
  // strictly isolated to the currently active company workspace.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const expectedCompanyId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    const handleRecordedChange = (event: Event) => {
      const detail = (event as CustomEvent<SessionChangeRecordedDetail>).detail;
      if (!detail?.entry) return;
      if (detail.companyId && detail.companyId !== expectedCompanyId) return;
      setSessionChanges((prev) => mergeAndSortChangeLogs([detail.entry], prev, expectedCompanyId));
    };
    window.addEventListener(SESSION_CHANGE_RECORDED_EVENT, handleRecordedChange);
    return () => {
      window.removeEventListener(SESSION_CHANGE_RECORDED_EVENT, handleRecordedChange);
    };
  }, [activeCompanyId, isDemoMode]);

  // 5. Lightweight server-side count refresh via getCountFromServer (scoped to activeCompanyId)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || !isCompanyScopeReady || cloudSyncStatus === 'quota_exceeded') return;
    if (!isCloudSyncModalOpen && !isResetConfirmOpen) return;

    let cancelled = false;
    const targetCompanyId = activeCompanyId;

    Promise.all([
      getCloudAssetCount(targetCompanyId),
      getCloudContractorCount(targetCompanyId),
      getCloudPpmScheduleCount(targetCompanyId),
      getCloudCalloutsCount(targetCompanyId),
      getCloudChangeLogsCount(targetCompanyId),
      getCloudPersonalJobsCount(uid, targetCompanyId),
      isAdmin ? getCloudTeamMembersCount(targetCompanyId) : Promise.resolve<number | null>(null),
    ])
      .then(([aCount, cCount, pCount, callCount, logCount, jobCount, userCount]) => {
        if (cancelled) return;
        setCloudAssetsCount(aCount);
        setCloudContractorsCount(cCount);
        setCloudPpmCount(pCount);
        setCloudCalloutsCount(callCount);
        setCloudChangeLogsCount(logCount);
        setCloudPersonalJobsCount(jobCount);
        if (typeof userCount === 'number') {
          setCloudUsersCount(userCount);
        }
      })
      .catch((err) => {
        console.warn('Could not refresh cloud collection counts:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, isAdmin, activeCompanyId, cloudSyncStatus === 'quota_exceeded', isCloudSyncModalOpen, isResetConfirmOpen]);

  // 6. Local cache load for Private Personal Jobs (and manager-assigned jobs) whenever signed-in user or company changes
  useEffect(() => {
    const ownerUid = effectivePersonalJobsOwnerUid;
    if (!ownerUid || isDemoMode) {
      if (!isDemoMode) {
        setPersonalJobs([]);
        setAssignedByMeJobs([]);
        setIsPersonalJobModalOpen(false);
        setPersonalJobToEdit(null);
      }
      return;
    }

    let cancelled = false;
    const targetCompanyId = activeCompanyId;
    const cached = loadPersonalJobsForUser(ownerUid, targetCompanyId, activePersonalJobsMemberId);
    const cachedAssigned = canManageJobs
      ? loadAssignedPersonalJobsByManager(ownerUid, targetCompanyId)
      : [];
    setAssignedByMeJobs(cachedAssigned);

    if (isImpersonating) {
      setPersonalJobs(cached);
    } else if (cached.some((j) => j.id.startsWith('JOB-EX-'))) {
      markPersonalJobExamplesSeeded(ownerUid, targetCompanyId);
      setPersonalJobs(cached);
    } else if (targetCompanyId === DEFAULT_COMPANY_ID && !hasSeededPersonalJobExamples(ownerUid, targetCompanyId)) {
      markPersonalJobExamplesSeeded(ownerUid, targetCompanyId);
      setPersonalJobs(cached);
      void import('./data/examplePersonalJobs').then(({ generateRandomExamplePersonalJobs }) => {
        if (cancelled) return;
        const examples = generateRandomExamplePersonalJobs({
          ownerUid,
          ownerName: currentUserDisplayNameRef.current,
          assets: assetsRef.current,
          perStageCount: 2,
          excludeTitles: cached.map((j) => j.title),
        });
        const sorted = sortPersonalJobs([...cached, ...examples]);
        setPersonalJobs(sorted);
        savePersonalJobsForUser(ownerUid, sorted, targetCompanyId, activePersonalJobsMemberId);
      });
    } else {
      setPersonalJobs(cached);
    }
    return () => {
      cancelled = true;
    };
  }, [effectivePersonalJobsOwnerUid, activePersonalJobsMemberId, activeCompanyId, isDemoMode, isImpersonating, canManageJobs]);

  // 7. On-demand ownerUid + ownerMemberId subscription for Personal Job Tracker (latched per company session)
  const shouldSyncPersonalJobs = Boolean(
    user?.uid &&
      !isImpersonating &&
      isCompanyScopeReady &&
      cloudSyncStatus !== 'quota_exceeded' &&
      (activeLatch.personalJobs || wantPersonalJobsNow)
  );

  useEffect(() => {
    const ownerUid = user?.uid;
    if (!ownerUid || !shouldSyncPersonalJobs) return;

    let isUnsubscribed = false;
    const targetCompanyId = activeCompanyId;
    const memberIdForSync = activePersonalJobsMemberId;

    const unsubPersonalJobs = subscribeToPersonalJobs(
      ownerUid,
      (cloudJobs) => {
        if (isUnsubscribed) return;
        const ownedCloudJobs = cloudJobs.filter((j) =>
          isPersonalJobOwnedBy(j, ownerUid, memberIdForSync)
        );
        setCloudPersonalJobsCount(ownedCloudJobs.filter((j) => j.ownerUid === ownerUid).length);

        const localJobs = loadPersonalJobsForUser(ownerUid, targetCompanyId, memberIdForSync);
        const mergedMap = new Map<string, PersonalJob>();
        for (const item of localJobs) {
          // Retain unpushed local self-created jobs, while always letting cloud drive manager-assigned jobs
          if (item.ownerUid === ownerUid && !item.assignedByUid) {
            mergedMap.set(item.id, item);
          }
        }
        for (const item of ownedCloudJobs) {
          mergedMap.set(item.id, item);
        }
        const sorted = sortPersonalJobs(Array.from(mergedMap.values()));
        setPersonalJobs(sorted);
        savePersonalJobsForUser(ownerUid, sorted, targetCompanyId, memberIdForSync);
      },
      (err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Firestore personal jobs subscription error:', err);
      },
      targetCompanyId,
      memberIdForSync
    );

    return () => {
      isUnsubscribed = true;
      unsubPersonalJobs();
    };
  }, [user?.uid, activePersonalJobsMemberId, shouldSyncPersonalJobs, activeCompanyId]);

  // 7b. Live subscription for jobs this Manager/Admin assigned into other team members' My Jobs
  useEffect(() => {
    const managerUid = user?.uid;
    if (!managerUid || !canManageJobs || !shouldSyncPersonalJobs) return;

    let isUnsubscribed = false;
    const targetCompanyId = activeCompanyId;

    const unsubAssigned = subscribeToAssignedPersonalJobs(
      managerUid,
      (cloudAssignedJobs) => {
        if (isUnsubscribed) return;
        const sorted = sortPersonalJobs(cloudAssignedJobs);
        setAssignedByMeJobs(sorted);
        saveAssignedPersonalJobsByManager(managerUid, sorted, targetCompanyId);
      },
      (err) => {
        if (isUnsubscribed) return;
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.warn('Firestore assigned personal jobs subscription error:', err);
      },
      targetCompanyId
    );

    return () => {
      isUnsubscribed = true;
      unsubAssigned();
    };
  }, [user?.uid, canManageJobs, shouldSyncPersonalJobs, activeCompanyId]);

  const handleSignInWithGoogle = async () => {
    try {
      setAccessRevokedMessage(null);
      setCloudSyncStatus('syncing');
      setCloudErrorMessage(null);
      const signedInUser = await loginWithGoogle();
      setUser(signedInUser);
      setIsSignInPromptOpen(false);

      if (!isSuperAdminUser(signedInUser)) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const identity = getFormattedUserIdentity(signedInUser);
        const logged = recordSessionChange(
          'update',
          `Google Sign-In: ${identity}`,
          `Authenticated via Google Account on ${dateStr} at ${timeStr}`,
          { userName: identity, companyId: activeCompanyId }
        );
        setSessionChanges((prev) => [logged, ...prev]);
      }
      setLastCloudSyncTime(new Date());
    } catch (err) {
      console.error('Sign in failed:', err);
      setCloudSyncStatus('error');
      setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      throw err;
    }
  };

  const handleSignInWithPin = async (
    selectedUser: string,
    pin: string,
    companyId: string = DEFAULT_COMPANY_ID,
    member?: ManagedTeamMember
  ) => {
    const normalizedHandle = selectedUser.trim().toLowerCase();
    const targetCompanyId = companyId || DEFAULT_COMPANY_ID;

    try {
      setAccessRevokedMessage(null);
      setCloudSyncStatus('syncing');
      setCloudErrorMessage(null);

      // Lock client context to the verified company BEFORE signing in and re-hydrate clean company cache
      hydrateCompanyLocalState(targetCompanyId, null);

      const signedInUser = await loginWithPin(normalizedHandle, pin, targetCompanyId);

      // Ensure /user_memberships/{uid} exists so Firestore tenant security rules authorize immediately
      const resolvedMember: ManagedTeamMember = member || {
        id: teamMemberDocIdFromUsername(normalizedHandle),
        username: normalizedHandle,
        name: getUserDisplayName(signedInUser),
        role: 'standard',
        companyId: targetCompanyId,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const membership = await ensurePinUserMembership(signedInUser, resolvedMember, targetCompanyId);
      setUserMembership(membership);
      setHasLoadedMembership(true);

      setUser(signedInUser);
      setIsSignInPromptOpen(false);

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const identity = getFormattedUserIdentity(signedInUser, membership);
      const logged = recordSessionChange(
        'update',
        `PIN Sign-In: ${identity}`,
        `User authenticated via Company Code & 6-digit PIN on ${dateStr} at ${timeStr}`,
        { userName: identity, companyId: targetCompanyId }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      setLastCloudSyncTime(new Date());
    } catch (err) {
      if (isExpectedPinAuthError(err)) {
        setCloudSyncStatus('disconnected');
        setCloudErrorMessage(null);
      } else {
        console.error('PIN sign in failed:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      }
      throw err;
    }
  };

  const handleCreatePinWithUser = async (
    selectedUser: string,
    pin: string,
    companyId: string = DEFAULT_COMPANY_ID,
    member?: ManagedTeamMember
  ) => {
    const normalizedHandle = selectedUser.trim().toLowerCase();
    const targetCompanyId = companyId || DEFAULT_COMPANY_ID;

    try {
      setAccessRevokedMessage(null);
      setCloudSyncStatus('syncing');
      setCloudErrorMessage(null);

      hydrateCompanyLocalState(targetCompanyId, null);

      const signedInUser = await createAccountWithPin(normalizedHandle, pin, targetCompanyId);

      const resolvedMember: ManagedTeamMember = member || {
        id: teamMemberDocIdFromUsername(normalizedHandle),
        username: normalizedHandle,
        name: getUserDisplayName(signedInUser),
        role: 'standard',
        companyId: targetCompanyId,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const membership = await ensurePinUserMembership(signedInUser, resolvedMember, targetCompanyId);
      setUserMembership(membership);
      setHasLoadedMembership(true);

      setUser(signedInUser);
      setIsSignInPromptOpen(false);

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const identity = getFormattedUserIdentity(signedInUser, membership);
      const logged = recordSessionChange(
        'create',
        `New PIN Created: ${identity}`,
        `User created initial 6-digit PIN and signed in on ${dateStr} at ${timeStr}`,
        { userName: identity, companyId: targetCompanyId }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      setLastCloudSyncTime(new Date());
    } catch (err) {
      if (isExpectedPinAuthError(err)) {
        setCloudSyncStatus('disconnected');
        setCloudErrorMessage(null);
      } else {
        console.error('Create PIN failed:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      }
      throw err;
    }
  };

  // Admin User Management CRUD handlers (Super Admin or Company Admin within activeCompanyId)
  const handleAddTeamMember = async (
    input: AddTeamMemberInput
  ): Promise<{ pinStatus: 'created' | 'already_exists' | 'self_setup'; billingNotice?: string }> => {
    if (!user || !isAdmin) {
      throw new Error('Only a Company Administrator or Super Admin can add users.');
    }
    if (!isDemoMode && isCompanySubscriptionBlockedForNewSeats(activeCompany)) {
      throw new Error(
        'Adding new users is paused while your Stripe subscription is past due or canceled. Please update your payment method in Manage Billing or click Resubscribe first.'
      );
    }

    const cleanName = input.name.trim();
    const cleanHandle = input.username.trim().toLowerCase();
    const cleanJobTitle = input.jobTitle?.trim() || undefined;
    const assignedRole: CompanyMemberRole =
      input.role === 'company_admin'
        ? 'company_admin'
        : input.role === 'manager'
          ? 'manager'
          : input.role === 'engineer'
            ? 'engineer'
            : 'standard';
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
      throw new Error(`The sign-in handle "${cleanHandle}" is already registered in this company.`);
    }

    let pinStatus: 'created' | 'already_exists' | 'self_setup' = 'self_setup';
    let provisionedUid: string | undefined;
    if (input.initialPin) {
      const provisioned = await provisionPinAccountForUser(
        cleanHandle,
        input.initialPin,
        activeCompanyId
      );
      pinStatus = provisioned.status;
      provisionedUid = provisioned.uid;
    }

    const newMember: ManagedTeamMember = {
      id: teamMemberDocIdFromUsername(cleanHandle),
      username: cleanHandle,
      name: cleanName,
      role: assignedRole,
      companyId: activeCompanyId,
      authUid: provisionedUid,
      status: 'active',
      jobTitle: cleanJobTitle,
      hasPinConfigured: pinStatus === 'created' || pinStatus === 'already_exists',
      createdAt: nowIso,
      createdBy: currentIdentity,
      updatedAt: nowIso,
    };

    await saveTeamMemberToCloud(newMember, activeCompanyId);

    if (provisionedUid) {
      await upsertUserMembership({
        uid: provisionedUid,
        companyId: activeCompanyId,
        memberId: newMember.id,
        username: cleanHandle,
        displayName: cleanName,
        role: assignedRole,
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }).catch((err) => {
        console.warn('Could not pre-write user membership record:', err);
      });
    }

    setTeamMembersRosterCleared(false, activeCompanyId);
    setTeamMembers((prev) => {
      const next = sortTeamMembers([...prev.filter((m) => m.id !== newMember.id), newMember]);
      saveTeamMembersToStorage(next, activeCompanyId);
      return next;
    });
    setHasLoadedTeamMembersFromCloud(true);

    let billingNotice: string | undefined;
    if (!isDemoMode && isCompanySubscriptionActive(activeCompany)) {
      try {
        const syncRes = await syncCompanySeatsWithStripe(activeCompanyId);
        if (syncRes.synced) {
          billingNotice = `Stripe subscription updated automatically from ${syncRes.previousSeats ?? syncRes.seatCount - 1} to ${syncRes.seatCount} ${syncRes.seatCount === 1 ? 'seat' : 'seats'} (${formatEstimatedMonthlyTotalGbp(syncRes.seatCount)} / month, pro-rated).`;
        }
      } catch (err) {
        console.warn('Auto Stripe seat sync after user add failed:', err);
        billingNotice =
          'Note: Could not auto-sync Stripe seat quantity immediately — click "Sync Seats Now" on the Billing card to retry.';
      }
    }

    const roleSummary = assignedRole === 'company_admin' ? 'Company Admin' : 'Standard User';
    const pinSummary =
      pinStatus === 'created'
        ? 'Initial 6-digit PIN provisioned by Administrator.'
        : pinStatus === 'already_exists'
          ? 'Existing PIN credentials retained for this handle.'
          : 'User will set their own 6-digit PIN on first sign-in.';

    const logged = recordSessionChange(
      'create',
      `User Added: ${cleanName}`,
      `Added ${roleSummary} "${cleanName}" (@${cleanHandle}${cleanJobTitle ? ` · ${cleanJobTitle}` : ''}). ${pinSummary}${billingNotice ? ` ${billingNotice}` : ''}`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);

    return { pinStatus, billingNotice };
  };

  const handleUpdateTeamMemberRole = async (
    member: ManagedTeamMember,
    nextRole: CompanyMemberRole
  ): Promise<void> => {
    if (!user || !isAdmin) {
      throw new Error('Only a Company Administrator or Super Admin can update user roles.');
    }

    const nowIso = new Date().toISOString();
    const updatedMember: ManagedTeamMember = {
      ...member,
      role: nextRole,
      companyId: activeCompanyId,
      updatedAt: nowIso,
    };

    await saveTeamMemberToCloud(updatedMember, activeCompanyId);

    if (member.authUid) {
      await upsertUserMembership({
        uid: member.authUid,
        companyId: activeCompanyId,
        memberId: member.id,
        username: member.username,
        displayName: member.name,
        role: nextRole,
        status: 'active',
        createdAt: member.createdAt || nowIso,
        updatedAt: nowIso,
      }).catch((err) => {
        console.warn('Could not sync updated role to user_memberships:', err);
      });
    }

    setTeamMembers((prev) => {
      const next = sortTeamMembers(prev.map((m) => (m.id === member.id ? updatedMember : m)));
      saveTeamMembersToStorage(next, activeCompanyId);
      return next;
    });

    const logged = recordSessionChange(
      'update',
      `User Role Updated: ${member.name}`,
      `Changed access level for "${member.name}" (@${member.username}) to ${formatCompanyMemberRoleLabel(nextRole)}.`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleUpdateMemberRbacFlags = async (
    member: ManagedTeamMember,
    patch: UserSubRoleFlags
  ): Promise<void> => {
    if (!isDemoMode && (!user || !isAdmin)) {
      throw new Error('Only a Company Administrator or Super Admin can update permission flags.');
    }

    const nowIso = new Date().toISOString();
    const updatedMember: ManagedTeamMember = {
      ...member,
      canApprovePOs: Boolean(patch.canApprovePOs),
      canManageCompliance: Boolean(patch.canManageCompliance),
      isReadOnlyClientApprover: Boolean(patch.isReadOnlyClientApprover),
      tradeTags: patch.tradeTags && patch.tradeTags.length > 0 ? patch.tradeTags : undefined,
      siteIds: patch.siteIds && patch.siteIds.length > 0 ? patch.siteIds : undefined,
      companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
      updatedAt: nowIso,
    };

    if (!isDemoMode) {
      await saveTeamMemberToCloud(updatedMember, activeCompanyId);
      if (member.authUid) {
        await upsertUserMembership({
          uid: member.authUid,
          companyId: activeCompanyId,
          memberId: member.id,
          username: member.username,
          displayName: member.name,
          role: member.role,
          status: member.status === 'suspended' ? 'revoked' : 'active',
          canApprovePOs: updatedMember.canApprovePOs,
          canManageCompliance: updatedMember.canManageCompliance,
          isReadOnlyClientApprover: updatedMember.isReadOnlyClientApprover,
          tradeTags: updatedMember.tradeTags,
          siteIds: updatedMember.siteIds,
          createdAt: member.createdAt || nowIso,
          updatedAt: nowIso,
        }).catch((err) => {
          console.warn('Could not sync RBAC flags to user_memberships:', err);
        });
      }
    }

    setTeamMembers((prev) => {
      const next = sortTeamMembers(prev.map((m) => (m.id === member.id ? updatedMember : m)));
      if (!isDemoMode) {
        saveTeamMembersToStorage(next, activeCompanyId);
      }
      return next;
    });

    const summaryBits = [
      updatedMember.canApprovePOs ? 'Approve POs' : null,
      updatedMember.canManageCompliance ? 'Manage Compliance' : null,
      updatedMember.isReadOnlyClientApprover ? 'Read-Only Client Approver' : null,
      updatedMember.tradeTags?.length ? `Trades: ${updatedMember.tradeTags.join(', ')}` : null,
      updatedMember.siteIds?.length ? `Sites: ${updatedMember.siteIds.join(', ')}` : null,
    ].filter(Boolean);

    const logged = recordSessionChange(
      'update',
      `RBAC Flags Updated: ${member.name}`,
      `Updated sub-role flags & scope for "${member.name}" (@${member.username}): ${
        summaryBits.length > 0 ? summaryBits.join(' · ') : 'Default base role permissions only'
      }.`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleToggleEngineerSelfAssign = async (allow: boolean): Promise<void> => {
    if (!isDemoMode && (!user || !isAdmin)) {
      throw new Error('Only a Company Administrator or Super Admin can change Engineer Self-Assignment.');
    }

    if (isDemoMode) {
      setDemoAllowSelfAssign(allow);
    } else {
      await updateCompanySelfAssignSetting(activeCompanyId, allow);
      setCompanies((prev) =>
        prev.map((c) => (c.id === activeCompanyId ? { ...c, allowEngineerSelfAssign: allow } : c))
      );
      setActiveCompanyRecord((prev) =>
        prev && prev.id === activeCompanyId
          ? { ...prev, allowEngineerSelfAssign: allow }
          : prev
      );
    }

    const logged = recordSessionChange(
      'update',
      `Engineer Self-Assign ${allow ? 'Enabled' : 'Disabled'}`,
      `Tenant setting allowEngineerSelfAssign set to ${allow ? 'true (Routine, trade/site-scoped Open Pool enabled)' : 'false (Admin dispatch only)'}.`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleSaveCompanyBranding = async (nextRaw: CompanyBrandingConfig): Promise<void> => {
    if (!isDemoMode && (!user || !isAdmin)) {
      throw new Error('Only a Company Administrator or Super Admin can update company branding.');
    }

    const targetCompanyId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    const clean = sanitizeCompanyBrandingInput(
      {
        ...nextRaw,
        updatedAt: new Date().toISOString(),
        updatedBy: currentIdentity,
      },
      activeCompany?.name
    );

    saveLocalCompanyBranding(targetCompanyId, clean);
    setCompanyBrandingOverride(clean);

    if (!isDemoMode && activeCompany) {
      await updateCompanyBrandingInCloud(activeCompany, clean);
      setCompanies((prev) =>
        prev.map((c) => (c.id === targetCompanyId ? { ...c, branding: clean } : c))
      );
      setActiveCompanyRecord((prev) =>
        prev && prev.id === targetCompanyId ? { ...prev, branding: clean } : prev
      );
    }

    if (clean.applyToPortals) {
      try {
        const {
          DEFAULT_EMERGENCY_BANNER,
          DEFAULT_WELCOME_MESSAGE,
          loadLocalTenantBranding,
          saveTenantBranding,
        } = await import('./services/tenantPortalService');
        const existingPortal = loadLocalTenantBranding(
          targetCompanyId,
          clean.displayName || activeCompany?.name || DEFAULT_COMPANY_NAME,
          buildings
        );
        const portalSlug =
          existingPortal?.tenantSlug ||
          (activeCompany?.code || targetCompanyId)
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-+|-+$/g, '') ||
          'estates-portal';
        await saveTenantBranding(
          {
            tenantId: targetCompanyId,
            tenantSlug: portalSlug,
            companyName: clean.displayName || activeCompany?.name || DEFAULT_COMPANY_NAME,
            logoUrl: clean.logoUrl || '',
            primaryColor: clean.primaryColor,
            welcomeMessage:
              clean.tagline || existingPortal?.welcomeMessage || DEFAULT_WELCOME_MESSAGE,
            emergencyBannerText:
              existingPortal?.emergencyBannerText || DEFAULT_EMERGENCY_BANNER,
            sites: existingPortal?.sites?.length ? existingPortal.sites : buildings,
            updatedAt: clean.updatedAt || new Date().toISOString(),
            updatedBy: currentIdentity,
          },
          {
            previousSlug: existingPortal?.tenantSlug,
            updatedBy: currentIdentity,
            syncToCloud: !isDemoMode,
          }
        );
      } catch (err) {
        console.warn('Tenant public portal branding sync warning:', err);
      }
    }

    const logged = recordSessionChange(
      'update',
      'Company Logo & Brand Customised',
      `Updated workspace branding (${clean.displayName || activeCompany?.name || 'Company'} · ${clean.primaryColor}${clean.logoUrl ? ' · Custom logo uploaded' : ''}).`,
      {
        userName: currentIdentity,
        companyId: targetCompanyId,
        skipPersistence: isDemoMode,
      }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleRemoveTeamMember = async (
    member: ManagedTeamMember
  ): Promise<{ billingNotice?: string }> => {
    if (!user || !isAdmin) {
      throw new Error('Only a Company Administrator or Super Admin can remove users.');
    }

    await deleteTeamMemberFromCloud(member.id, activeCompanyId);
    if (member.authUid) {
      await revokeUserMembership(member.authUid).catch((err) => {
        console.warn('Could not revoke user membership doc:', err);
      });
    }

    const remaining = sortTeamMembers(teamMembers.filter((m) => m.id !== member.id));
    if (remaining.length === 0) {
      setTeamMembersRosterCleared(true, activeCompanyId);
    }
    setTeamMembers(remaining);
    saveTeamMembersToStorage(remaining, activeCompanyId);
    setHasLoadedTeamMembersFromCloud(true);

    let billingNotice: string | undefined;
    if (!isDemoMode && isCompanySubscriptionActive(activeCompany)) {
      try {
        const syncRes = await syncCompanySeatsWithStripe(activeCompanyId);
        if (syncRes.synced) {
          billingNotice = `Stripe subscription reduced automatically from ${syncRes.previousSeats ?? syncRes.seatCount + 1} to ${syncRes.seatCount} ${syncRes.seatCount === 1 ? 'seat' : 'seats'} (${formatEstimatedMonthlyTotalGbp(syncRes.seatCount)} / month, pro-rated credit applied).`;
        }
      } catch (err) {
        console.warn('Auto Stripe seat sync after user remove failed:', err);
        billingNotice =
          'Note: Could not auto-sync Stripe seat quantity immediately — click "Sync Seats Now" on the Billing card to retry.';
      }
    }

    const logged = recordSessionChange(
      'delete',
      `User Removed: ${member.name}`,
      `Removed "${member.name}" (@${member.username}) from this company workspace and revoked access.${billingNotice ? ` ${billingNotice}` : ''}`,
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
    return { billingNotice };
  };

  const handleRestoreDefaultTeamMembers = async (): Promise<void> => {
    if (!user || !isAdmin) {
      throw new Error('Only an Administrator can restore default users.');
    }
    if (activeCompanyId !== DEFAULT_COMPANY_ID) {
      throw new Error('Default Estates team members can only be restored on the primary workspace.');
    }

    const defaults = sortTeamMembers(
      DEFAULT_MANAGED_TEAM_MEMBERS.map((m) => ({ ...m, companyId: DEFAULT_COMPANY_ID }))
    );
    setTeamMembersRosterCleared(false, activeCompanyId);
    await seedTeamMembersToCloud(defaults, activeCompanyId);
    setTeamMembers(defaults);
    saveTeamMembersToStorage(defaults, activeCompanyId);
    setHasLoadedTeamMembersFromCloud(true);

    const logged = recordSessionChange(
      'create',
      'Default Team Roster Restored',
      `Restored ${defaults.length} default team members (${defaults.map((m) => m.name).join(', ')}).`,
      { count: defaults.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Super Admin Company Management CRUD Handlers
  const handleCreateCompany = async (input: CreateCompanyInput): Promise<CompanyRecord> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can create companies.');
    }

    const created = await createCompanyInCloud({
      name: input.name,
      code: input.code,
      industry: input.industry,
      notes: input.notes,
      createdBy: currentIdentity,
    });

    // Optionally seed the initial Company Admin inside the newly created company
    if (input.initialAdmin) {
      const nowIso = new Date().toISOString();
      const adminHandle = input.initialAdmin.username.trim().toLowerCase();
      let pinProvisioned: { status: 'created' | 'already_exists'; uid?: string } | null = null;
      if (input.initialAdmin.initialPin) {
        pinProvisioned = await provisionPinAccountForUser(
          adminHandle,
          input.initialAdmin.initialPin,
          created.id
        );
      }

      const initialAdminMember: ManagedTeamMember = {
        id: teamMemberDocIdFromUsername(adminHandle),
        username: adminHandle,
        name: input.initialAdmin.name.trim(),
        role: 'company_admin',
        companyId: created.id,
        authUid: pinProvisioned?.uid,
        status: 'active',
        jobTitle: input.initialAdmin.jobTitle || 'Company Administrator',
        hasPinConfigured: Boolean(pinProvisioned),
        createdAt: nowIso,
        createdBy: currentIdentity,
        updatedAt: nowIso,
      };

      await saveTeamMemberToCloud(initialAdminMember, created.id);

      if (pinProvisioned?.uid) {
        await upsertUserMembership({
          uid: pinProvisioned.uid,
          companyId: created.id,
          memberId: initialAdminMember.id,
          username: adminHandle,
          displayName: initialAdminMember.name,
          role: 'company_admin',
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        }).catch((err) => {
          console.warn('Could not write initial Company Admin membership:', err);
        });
      }
    }

    return created;
  };

  const handleUpdateCompany = async (
    company: CompanyRecord,
    updates: UpdateCompanyInput
  ): Promise<void> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can update company settings.');
    }
    await updateCompanyInCloud(company, updates);
  };

  const handleDeleteCompany = async (company: CompanyRecord): Promise<void> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can delete companies.');
    }
    await deleteCompanyInCloud(company);
    if (activeCompanyId === company.id) {
      const remaining = companies.filter((c) => c.id !== company.id);
      const nextCompany = remaining.find((c) => c.status === 'active') || remaining[0];
      if (nextCompany) {
        handleSwitchCompany(nextCompany.id, false);
      } else {
        setActiveCompanyRecord(null);
      }
    }
  };

  const handleSeedDemoCompanies = async (
    forceRegenerate: boolean = false
  ): Promise<SeedDemoCompaniesResult> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can generate sample companies.');
    }
    const { seedThreeDemoCompanies, ensureRandomPinUserForEveryCompany } = await import(
      './data/demoCompaniesSeeder'
    );
    const result = await seedThreeDemoCompanies({
      currentUser: user,
      createdByIdentity: currentIdentity,
      forceRegenerate,
    });
    const pinRes = await ensureRandomPinUserForEveryCompany({
      companies: [...companies, ...result.companies],
      forceCreateNew: false,
    }).catch((err) => {
      console.warn('Could not verify PIN users after seeding demo companies:', err);
      return null;
    });
    if (pinRes) {
      setProvisionedPinUsers(pinRes.users);
    }
    if (result.companies.some((c) => c.id === activeCompanyId)) {
      hydrateCompanyLocalState(activeCompanyId);
    }
    return result;
  };

  const handleProvisionPinUsers = async (
    forceCreateNew: boolean = false
  ): Promise<ProvisionPinUsersResult> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can provision company PIN users.');
    }
    const { ensureRandomPinUserForEveryCompany } = await import('./data/demoCompaniesSeeder');
    const result = await ensureRandomPinUserForEveryCompany({
      companies,
      forceCreateNew,
    });
    setProvisionedPinUsers(result.users);
    return result;
  };

  const handleSyncAllCompaniesStatus = async (): Promise<AllCompaniesCompletionSyncResult> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can sync PPMs and jobs across all companies.');
    }
    const { syncAllCompaniesCompletionStatus } = await import('./utils/companyJobsCompletionSync');
    const result = await syncAllCompaniesCompletionStatus({
      currentUser: user,
      actorIdentity: currentIdentity,
      companies,
    });
    const currentCid = getActiveCompanyId();
    if (result.updatedCompanyIds.includes(currentCid)) {
      const refreshedAssets = loadStoredAssets(currentCid);
      lastPersistedAssetsRef.current = refreshedAssets;
      setAssets(refreshedAssets);
      setCallouts(loadCalloutsFromStorage(currentCid));
      setReactiveJobs(loadLocalReactiveJobs(currentCid));
      setTenantPublicReports(loadLocalTenantPublicReports(currentCid));
      setPersonalJobs(loadPersonalJobsForUser(user.uid, currentCid));
      setSessionChanges(loadSessionChanges(currentCid));
    }
    setDemoShowcaseRefreshTick((n) => n + 1);
    return result;
  };

  const handleSyncWorkingYearAllCompanies = async (
    onProgress?: (companyName: string, index: number, total: number) => void
  ): Promise<AllCompaniesWorkingYearSyncResult> => {
    if (!user || !isSuperAdmin) {
      throw new Error('Only the Platform Super Admin can populate full-year working company data.');
    }
    const { syncAllCompaniesWorkingYear } = await import('./utils/workingCompanyYearSync');
    const result = await syncAllCompaniesWorkingYear({
      currentUser: user,
      actorIdentity: currentIdentity,
      companies,
      onProgress,
    });
    const currentCid = getActiveCompanyId();
    if (result.updatedCompanyIds.includes(currentCid)) {
      const refreshedAssets = loadStoredAssets(currentCid);
      lastPersistedAssetsRef.current = refreshedAssets;
      setAssets(refreshedAssets);
      setContractors(loadStoredContractors(currentCid));
      setCallouts(loadCalloutsFromStorage(currentCid));
      setReactiveJobs(loadLocalReactiveJobs(currentCid));
      setPpmRegimes(loadLocalPpmRegimes(currentCid));
      setPurchaseOrders(loadLocalPurchaseOrders(currentCid));
      setCostCodes(loadLocalCostCodes(currentCid));
      setComplianceDocuments(loadLocalComplianceDocuments(currentCid));
      setSessionChanges(loadSessionChanges(currentCid));
    }
    setDemoShowcaseRefreshTick((n) => n + 1);
    return result;
  };

  const handleOpenSignInModal = (actionDesc: string = 'access your estates account') => {
    setSignInPromptAction(actionDesc);
    setIsSignInPromptOpen(true);
  };

  const handleSignOutUser = async () => {
    try {
      if (user && !isSuperAdminUser(user)) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const identity = getFormattedUserIdentity(user, userMembership);
        recordSessionChange(
          'update',
          `Sign-Out: ${identity}`,
          `Signed out from CAFM portal on ${dateStr} at ${timeStr}`,
          { userName: identity, companyId: activeCompanyId }
        );
      }
      await logoutUser();
      clearAllClientDataCache();
      setImpersonatedMember(null);
      setSessionChanges([]);
      setUser(null);
      setUserMembership(null);
      setHasLoadedMembership(false);
      setActiveCompanyRecord(null);
      setCompanies([]);
      setProvisionedPinUsers([]);
      try {
        localStorage.removeItem('estates_cafm_superadmin_companies_cache_v1');
      } catch {
        // ignore storage errors
      }
      setActiveView('table');
      setCloudSyncStatus('disconnected');
      setIsCloudSyncModalOpen(false);
      setViewingPassportAsset(null);
      setEditingAsset(null);
      setIsNewAssetOpen(false);
      setViewingCalloutDetail(null);
      setCalloutToUpdate(null);
      setIsNewCalloutOpen(false);
      setPersonalJobs([]);
      setAssignedByMeJobs([]);
      setTenantPublicReports([]);
      setReactiveJobs([]);
      setIsEngineerMobileOpen(false);
      setCalloutInitialSubTab('log');
      setCalloutInitialQrAssetId(null);
      setIsPersonalJobModalOpen(false);
      setPersonalJobToEdit(null);
      setPersonalJobDefaultAssignMode(false);
      setPersonalJobDefaultAssigneeMemberId(null);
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

  // One-time local self-healing check: ensure baseline callouts are normalized locally on primary company only
  useEffect(() => {
    if (activeCompanyId !== DEFAULT_COMPANY_ID) return;
    let currentList = callouts;
    let needsSave = false;

    if (currentList.length < 75 && !isSystemPurged(DEFAULT_COMPANY_ID)) {
      const existingIds = new Set(currentList.map((c) => c.id));
      const missing = INITIAL_GOODENOUGH_CALLOUTS.filter((c) => !existingIds.has(c.id));
      if (missing.length > 0) {
        currentList = [...currentList, ...missing];
        needsSave = true;
      }
    }

    const { migrated, hasChanges } = migrateCalloutDatesAwayFromNovDec(currentList);
    if (hasChanges || needsSave) {
      setCallouts(migrated);
      saveCalloutsToStorage(migrated, DEFAULT_COMPANY_ID);
    }
  }, []);

  const handlePushToCloud = async () => {
    let activeUser = user;
    if (!activeUser) {
      activeUser = await loginWithGoogle();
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

      const tasks: Promise<unknown>[] = [
        seedAssetsToCloud(sanitizedAssets, currentIdentity),
        seedContractorsToCloud(sanitizedContractors, currentIdentity),
        seedPpmSchedulesToCloud(ppmItems),
        seedCalloutsToCloud(linkedCallouts, currentIdentity),
        seedChangeLogsToCloud(sessionChanges),
      ];

      if (activeUser?.uid) {
        const myOwnedJobs = personalJobs.filter((j) => j.ownerUid === activeUser!.uid);
        tasks.push(replacePersonalJobsInCloud(myOwnedJobs, activeUser.uid));
      }

      if (activeUser && isAdmin) {
        tasks.push(replaceTeamMembersInCloud(teamMembers, activeCompanyId));
      }

      await Promise.all(tasks);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
      setCloudAssetsCount(sanitizedAssets.length);
      setCloudContractorsCount(sanitizedContractors.length);
      setCloudPpmCount(ppmItems.length);
      setCloudCalloutsCount(callouts.length);
      setCloudChangeLogsCount(sessionChanges.length);
      if (activeUser?.uid) {
        setCloudPersonalJobsCount(personalJobs.filter((j) => j.ownerUid === activeUser!.uid).length);
      }
      if (activeUser && isAdmin) {
        setCloudUsersCount(teamMembers.length);
      }
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push to cloud error');
    }
  };

  const QUOTA_EXCEEDED_USER_MESSAGE =
    'Free daily Firestore read quota reached. Cloud sync is paused and the app is running in local storage mode. Free quota resets at midnight Pacific Time, or you can upgrade in Firebase Console.';

  const handleCloudOperationFailure = (err: unknown, contextLabel: string): Error => {
    if (isFirestoreQuotaError(err)) {
      markQuotaExceededNow();
      setCloudSyncStatus('quota_exceeded');
      setCloudErrorMessage(QUOTA_EXCEEDED_USER_MESSAGE);
      console.warn(`${contextLabel}: Firestore free daily quota reached; running in local storage mode.`);
      return new Error(QUOTA_EXCEEDED_USER_MESSAGE);
    }
    console.error(`${contextLabel}:`, err);
    setCloudSyncStatus('error');
    const msg = err instanceof Error ? err.message : String(err);
    setCloudErrorMessage(msg);
    return err instanceof Error ? err : new Error(msg);
  };

  const handlePullFromCloud = async () => {
    if (isQuotaCooldownActive()) {
      setCloudSyncStatus('quota_exceeded');
      setCloudErrorMessage(QUOTA_EXCEEDED_USER_MESSAGE);
      throw new Error(QUOTA_EXCEEDED_USER_MESSAGE);
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const activeUid = user?.uid || auth.currentUser?.uid || null;
      const activeIsAdmin = isAdmin;

      const [cloudAssets, cloudContractors, cloudPpm, cloudCallouts, cloudLogs, cloudMyJobs, cloudUsers] = await withTimeout(
        Promise.all([
          fetchAssetsFromCloud(activeCompanyId),
          fetchContractorsFromCloud(activeCompanyId),
          fetchPpmSchedulesFromCloud(activeCompanyId),
          fetchCalloutsFromCloud(activeCompanyId),
          fetchChangeLogsFromCloud(activeCompanyId),
          activeUid
            ? fetchPersonalJobsFromCloud(activeUid, activeCompanyId, activePersonalJobsMemberId)
            : Promise.resolve<PersonalJob[]>([]),
          activeIsAdmin ? fetchTeamMembersFromCloud(activeCompanyId) : Promise.resolve<ManagedTeamMember[] | null>(null),
        ]),
        8000,
        'Cloud connection timed out after 8 seconds'
      );
      let workingAssets = assets;
      if (cloudAssets && cloudAssets.length > 0) {
        clearPurgedSentinel(activeCompanyId);
        workingAssets = cloudAssets;
        setCloudAssetsCount(cloudAssets.length);
      }
      if (cloudPpm && cloudPpm.length > 0) {
        clearPurgedSentinel(activeCompanyId);
        workingAssets = applyPpmSchedulesToAssets(workingAssets, cloudPpm);
        setCloudPpmCount(cloudPpm.length);
      }
      if (workingAssets !== assets) {
        setAssets(workingAssets);
        saveAssetsToStorage(workingAssets, activeCompanyId);
      }
      if (cloudContractors && cloudContractors.length > 0) {
        clearPurgedSentinel(activeCompanyId);
        setContractors(cloudContractors);
        saveContractorsToStorage(cloudContractors, activeCompanyId);
        setCloudContractorsCount(cloudContractors.length);
      }
      if (cloudCallouts && cloudCallouts.length > 0) {
        clearPurgedSentinel(activeCompanyId);
        if (activeCompanyId !== DEFAULT_COMPANY_ID || cloudCallouts.length >= 75) {
          setCallouts(cloudCallouts);
          saveCalloutsToStorage(cloudCallouts, activeCompanyId);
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
      if (activeUid && Array.isArray(cloudMyJobs)) {
        const sortedJobs = sortPersonalJobs(
          cloudMyJobs.filter((j) => isPersonalJobOwnedBy(j, activeUid, activePersonalJobsMemberId))
        );
        setPersonalJobs(sortedJobs);
        savePersonalJobsForUser(activeUid, sortedJobs, activeCompanyId, activePersonalJobsMemberId);
        setCloudPersonalJobsCount(sortedJobs.filter((j) => j.ownerUid === activeUid).length);
      }
      if (activeIsAdmin && Array.isArray(cloudUsers)) {
        const sortedUsers = sortTeamMembers(cloudUsers);
        setTeamMembersRosterCleared(sortedUsers.length === 0);
        setTeamMembers(sortedUsers);
        saveTeamMembersToStorage(sortedUsers);
        setCloudUsersCount(sortedUsers.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Pull from cloud error');
    }
  };

  // One-click manual retry for cloud synchronization (probes with 1 read first before pulling collections)
  const handleRetryCloudSync = async () => {
    clearQuotaCooldown();
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    const probeResult = await probeFirestoreReadQuota(activeCompanyId);
    if (probeResult === 'quota_exceeded') {
      setCloudSyncStatus('quota_exceeded');
      setCloudErrorMessage(QUOTA_EXCEEDED_USER_MESSAGE);
      return;
    }
    if (probeResult === 'error') {
      setCloudSyncStatus('error');
      setCloudErrorMessage('Cloud connection could not be reached. Please check your network and try again.');
      return;
    }
    try {
      await handlePullFromCloud();
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        setCloudSyncStatus('quota_exceeded');
        setCloudErrorMessage(QUOTA_EXCEEDED_USER_MESSAGE);
      } else {
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : 'Cloud connection timed out');
      }
    }
  };

  // Dedicated Compliance & Risk Intelligence / PPM Cloud Push & Pull
  const handlePushPpmToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const ppmItems = extractPpmScheduleItems(assets);
      await Promise.all([
        seedPpmSchedulesToCloud(ppmItems),
        seedAssetsToCloud(assets, currentIdentity),
      ]);
      setCloudPpmCount(ppmItems.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push compliance & risk schedule to cloud error');
    }
  };

  const handlePullPpmFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const [cloudPpm, cloudAssets] = await Promise.all([
        fetchPpmSchedulesFromCloud(),
        fetchAssetsFromCloud(),
      ]);
      let updated = assets;
      if (cloudAssets && cloudAssets.length > 0) {
        clearPurgedSentinel();
        updated = applyComplianceRiskItemsToAssets(updated, extractComplianceRiskItems(cloudAssets));
      }
      if (cloudPpm && cloudPpm.length > 0) {
        clearPurgedSentinel();
        updated = applyPpmSchedulesToAssets(updated, cloudPpm);
        setCloudPpmCount(cloudPpm.length);
      }
      if (updated !== assets) {
        setAssets(updated);
        saveAssetsToStorage(updated);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Pull compliance & risk schedule from cloud error');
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
      await seedAssetsToCloud(sanitizedAssets, currentIdentity);
      setCloudAssetsCount(sanitizedAssets.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push assets to cloud error');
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
      throw handleCloudOperationFailure(err, 'Pull assets from cloud error');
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
      await seedContractorsToCloud(sanitizedContractors, currentIdentity);
      setCloudContractorsCount(sanitizedContractors.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push contractors to cloud error');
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
      throw handleCloudOperationFailure(err, 'Pull contractors from cloud error');
    }
  };

  // Dedicated Callouts Cloud Push & Pull
  const handlePushCalloutsToCloud = async () => {
    if (!user) {
      await loginWithGoogle();
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      await seedCalloutsToCloud(linkedCallouts, currentIdentity);
      setCloudCalloutsCount(linkedCallouts.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push callouts to cloud error');
    }
  };

  const handlePullCalloutsFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudCallouts = await fetchCalloutsFromCloud();
      if (cloudCallouts && cloudCallouts.length > 0) {
        clearPurgedSentinel();
        setCallouts(cloudCallouts);
        saveCalloutsToStorage(cloudCallouts);
        setCloudCalloutsCount(cloudCallouts.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Pull callouts from cloud error');
    }
  };

  // Dedicated My Jobs Private Cloud Push & Pull (strictly scoped to signed-in ownerUid; never logged to shared Change Log)
  const handlePushPersonalJobsToCloud = async () => {
    let activeUser = user;
    if (!activeUser) {
      activeUser = await loginWithGoogle();
    }
    if (!activeUser?.uid) {
      throw new Error('Sign in to sync your private My Jobs board.');
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const myOwnedJobs = personalJobs
        .filter((j) => j.ownerUid === activeUser!.uid)
        .map((j) => ({ ...j, ownerUid: activeUser!.uid, ownerName: j.ownerName || currentUserDisplayName }));
      await replacePersonalJobsInCloud(myOwnedJobs, activeUser.uid);
      setCloudPersonalJobsCount(myOwnedJobs.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push private My Jobs to cloud error');
    }
  };

  const handlePullPersonalJobsFromCloud = async () => {
    const activeUid = user?.uid || auth.currentUser?.uid;
    if (!activeUid) {
      throw new Error('Sign in to pull your private My Jobs board.');
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudJobs = await fetchPersonalJobsFromCloud(
        activeUid,
        activeCompanyId,
        activePersonalJobsMemberId
      );
      const sorted = sortPersonalJobs(
        cloudJobs.filter((j) => isPersonalJobOwnedBy(j, activeUid, activePersonalJobsMemberId))
      );
      setPersonalJobs(sorted);
      savePersonalJobsForUser(activeUid, sorted, activeCompanyId, activePersonalJobsMemberId);
      setCloudPersonalJobsCount(sorted.filter((j) => j.ownerUid === activeUid).length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Pull private My Jobs from cloud error');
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
      await seedChangeLogsToCloud(sessionChanges, activeCompanyId);
      setCloudChangeLogsCount(sessionChanges.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push change log to cloud error');
    }
  };

  const handlePullChangeLogsFromCloud = async () => {
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudLogs = await fetchChangeLogsFromCloud(activeCompanyId);
      if (cloudLogs && cloudLogs.length > 0) {
        clearPurgedSentinel(activeCompanyId);
        const merged = mergeAndSortChangeLogs(
          cloudLogs,
          loadSessionChanges(activeCompanyId),
          activeCompanyId
        );
        setSessionChanges(merged);
        saveSessionChanges(merged, activeCompanyId);
        setCloudChangeLogsCount(cloudLogs.length);
      }
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Pull change log from cloud error');
    }
  };

  // Dedicated Users Roster Cloud Push & Pull (Administrators Only)
  const handlePushUsersToCloud = async () => {
    if (!user || !isAdmin) {
      throw new Error('Only a Company Administrator or Super Admin can push the Users roster to Cloud DB.');
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const sorted = sortTeamMembers(teamMembers);
      await replaceTeamMembersInCloud(sorted, activeCompanyId);
      setCloudUsersCount(sorted.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Push users roster to cloud error');
    }
  };

  const handlePullUsersFromCloud = async () => {
    if (!user || !isAdmin) {
      throw new Error('Only a Company Administrator or Super Admin can pull the Users roster from Cloud DB.');
    }
    setCloudSyncStatus('syncing');
    setCloudErrorMessage(null);
    try {
      const cloudUsers = await fetchTeamMembersFromCloud(activeCompanyId);
      const sorted = sortTeamMembers(cloudUsers);
      setTeamMembersRosterCleared(sorted.length === 0, activeCompanyId);
      setTeamMembers(sorted);
      saveTeamMembersToStorage(sorted, activeCompanyId);
      setCloudUsersCount(sorted.length);
      setCloudSyncStatus('connected');
      setLastCloudSyncTime(new Date());
    } catch (err) {
      throw handleCloudOperationFailure(err, 'Pull users roster from cloud error');
    }
  };

  // Unified selective restore across all 7 Estates CAFM sections (single-section, cherry-picked, or all)
  const handleRestoreSnapshot = (snapshot: DatabaseSnapshot, selectedSections?: BackupSectionKey[]) => {
    clearPurgedSentinel();

    const availableSections = getAvailableSectionsInSnapshot(snapshot, {
      isAdmin,
      ownerUid: user?.uid,
      allowImportedPrivate: true,
    });

    if (selectedSections?.includes('users') && !isAdmin) {
      throw new Error('Only an Estates Administrator can restore a Users roster backup.');
    }

    const sectionsToRestore =
      selectedSections && selectedSections.length > 0
        ? selectedSections.filter((s) => availableSections.includes(s) && !(s === 'users' && !isAdmin))
        : availableSections;

    if (sectionsToRestore.length === 0) {
      if (snapshot.backupType === 'users' && !isAdmin) {
        throw new Error('Only an Estates Administrator can restore a Users roster backup.');
      }
      throw new Error('No permitted or restorable sections were found in the selected backup.');
    }

    let workingAssets = assets;
    let assetsModified = false;
    let complianceModified = false;
    let restoredAssetsCount = assets.length;
    let restoredContractorsCount = contractors.length;
    const restoredLabels: string[] = [];
    const restoredSharedSections: string[] = [];
    const shouldSyncCloud = Boolean(user && cloudSyncStatus !== 'quota_exceeded');

    // 1. Register
    if (sectionsToRestore.includes('register')) {
      if (!snapshot.assets || !Array.isArray(snapshot.assets)) {
        throw new Error('Backup does not contain a valid Register asset list.');
      }
      workingAssets = snapshot.assets.map((a) => ({ ...a, id: sanitizeDocId(a.id) }));
      assetsModified = true;
      restoredAssetsCount = workingAssets.length;
      setSelectedIds([]);
      setFilters(INITIAL_FILTERS);
      restoredLabels.push(`Register (${workingAssets.length})`);
      restoredSharedSections.push('Register');
    }

    // 2. Compliance & Risk Intelligence
    if (sectionsToRestore.includes('compliance_risk')) {
      if (snapshot.complianceRiskItems && snapshot.complianceRiskItems.length > 0) {
        workingAssets = applyComplianceRiskItemsToAssets(workingAssets, snapshot.complianceRiskItems);
        complianceModified = true;
        assetsModified = true;
        restoredLabels.push(`Compliance & Risk (${snapshot.complianceRiskItems.length})`);
        restoredSharedSections.push('Compliance & Risk Intelligence');
      } else if (snapshot.ppmScheduleItems && snapshot.ppmScheduleItems.length > 0) {
        workingAssets = applyPpmSchedulesToAssets(workingAssets, snapshot.ppmScheduleItems);
        complianceModified = true;
        assetsModified = true;
        restoredLabels.push(`Compliance & Risk (${snapshot.ppmScheduleItems.length})`);
        restoredSharedSections.push('Compliance & Risk Intelligence');
      } else if (snapshot.assets && snapshot.assets.length > 0) {
        const extracted = extractComplianceRiskItems(snapshot.assets);
        workingAssets = applyComplianceRiskItemsToAssets(workingAssets, extracted);
        complianceModified = true;
        assetsModified = true;
        restoredLabels.push(`Compliance & Risk (${extracted.length})`);
        restoredSharedSections.push('Compliance & Risk Intelligence');
      }
    }

    if (assetsModified) {
      setAssets(workingAssets);
      saveAssetsToStorage(workingAssets);
      restoredAssetsCount = workingAssets.length;
      if (shouldSyncCloud) {
        seedAssetsToCloud(workingAssets, currentIdentity).catch((err) => {
          console.warn('Could not sync restored assets to cloud:', err);
        });
        if (complianceModified || sectionsToRestore.includes('register')) {
          seedPpmSchedulesToCloud(extractPpmScheduleItems(workingAssets)).catch((err) => {
            console.warn('Could not sync restored PPM compliance records to cloud:', err);
          });
        }
      }
    }

    // 3. Contractors
    if (sectionsToRestore.includes('contractors')) {
      const restoredContractors = (snapshot.contractors || []).map((c) => ({
        ...c,
        id: sanitizeDocId(c.id),
      }));
      setContractors(restoredContractors);
      saveContractorsToStorage(restoredContractors);
      restoredContractorsCount = restoredContractors.length;
      if (shouldSyncCloud) {
        seedContractorsToCloud(restoredContractors, currentIdentity).catch((err) => {
          console.warn('Could not sync restored contractors to cloud:', err);
        });
      }
      restoredLabels.push(`Contractors (${restoredContractors.length})`);
      restoredSharedSections.push('Contractors');
    }

    // 4. Callouts
    if (sectionsToRestore.includes('callouts')) {
      const restoredCallouts = Array.isArray(snapshot.callouts) ? snapshot.callouts : [];
      setCallouts(restoredCallouts);
      saveCalloutsToStorage(restoredCallouts);
      if (shouldSyncCloud) {
        seedCalloutsToCloud(restoredCallouts, currentIdentity).catch((err) => {
          console.warn('Could not sync restored callouts to cloud:', err);
        });
      }
      restoredLabels.push(`Callouts (${restoredCallouts.length})`);
      restoredSharedSections.push('Callouts');
    }

    // 5. My Jobs (Strictly Private — re-owned to active user, NEVER written to shared Change Log)
    if (sectionsToRestore.includes('my_jobs')) {
      if (!user?.uid) {
        throw new Error('Sign in to restore your private My Jobs backup.');
      }
      const rawJobs = Array.isArray(snapshot.personalJobs) ? snapshot.personalJobs : [];
      const reScopedJobs = rawJobs.map((j) => ({
        ...j,
        id: sanitizeDocId(j.id),
        ownerUid: user.uid,
        ownerName: currentUserDisplayName,
      }));
      const sortedJobs = sortPersonalJobs(reScopedJobs);
      setPersonalJobs(sortedJobs);
      savePersonalJobsForUser(user.uid, sortedJobs);
      if (shouldSyncCloud) {
        replacePersonalJobsInCloud(sortedJobs, user.uid)
          .then(() => setCloudPersonalJobsCount(sortedJobs.length))
          .catch((err) => {
            console.warn('Could not sync restored private My Jobs to cloud:', err);
          });
      }
      restoredLabels.push(`My Jobs (${sortedJobs.length})`);
    }

    // 6. Change Log
    if (sectionsToRestore.includes('changelog')) {
      const restoredLogs = mergeAndSortChangeLogs(snapshot.changeLogEntries || [], []);
      saveSessionChanges(restoredLogs);
      setSessionChanges(restoredLogs);
      if (shouldSyncCloud) {
        seedChangeLogsToCloud(restoredLogs).catch((err) => {
          console.warn('Could not sync restored change log entries to cloud:', err);
        });
      }
      restoredLabels.push(`Change Log (${restoredLogs.length})`);
      restoredSharedSections.push('Change Log');
    }

    // 7. Users (Strictly Administrators Only)
    if (sectionsToRestore.includes('users')) {
      if (!isAdmin) {
        throw new Error('Only an Estates Administrator can restore a Users roster backup.');
      }
      const restoredUsers = sortTeamMembers(snapshot.teamMembers || []);
      setTeamMembersRosterCleared(restoredUsers.length === 0);
      setTeamMembers(restoredUsers);
      saveTeamMembersToStorage(restoredUsers);
      if (shouldSyncCloud) {
        replaceTeamMembersInCloud(restoredUsers)
          .then(() => setCloudUsersCount(restoredUsers.length))
          .catch((err) => {
            console.warn('Could not sync restored users roster to cloud:', err);
          });
      }
      restoredLabels.push(`Users (${restoredUsers.length})`);
      restoredSharedSections.push('Users');
    }

    // Record shared Change Log entry ONLY for non-private sections (never log private My Jobs)
    if (restoredSharedSections.length > 0) {
      const logged = recordSessionChange(
        restoredSharedSections.length > 1 ? 'reset' : 'update',
        restoredSharedSections.length === 1
          ? `${restoredSharedSections[0]} Restored from Backup`
          : `Database Restored (${restoredSharedSections.length} Sections)`,
        `Restored ${restoredSharedSections.join(', ')} from backup "${snapshot.fileName}" (${snapshot.snapshotDate})`,
        { count: restoredSharedSections.length, userName: currentIdentity }
      );
      setSessionChanges((prev) => mergeAndSortChangeLogs([logged], prev));
    }

    setLastSaved(new Date());
    setRestoreSuccessNotice({
      title:
        restoredLabels.length === 1
          ? `${restoredLabels[0]} Restored from Backup`
          : `Restored ${restoredLabels.length} Sections: ${restoredLabels.join(', ')}`,
      source: snapshot.fileName,
      assetsCount: restoredAssetsCount,
      contractorsCount: restoredContractorsCount,
    });
  };

  // ============================================================================
  // Company Admin 3-Slot Full Database Backups & Safe Rollback (Phase 1–4)
  // ============================================================================
  const [companyBackups, setCompanyBackups] = useState<CompanyBackupRecord[]>([]);
  const [isLoadingCompanyBackups, setIsLoadingCompanyBackups] = useState(false);
  const [isCreatingCompanyBackup, setIsCreatingCompanyBackup] = useState(false);
  const autoDailyBackupCheckedRef = useRef<Set<string>>(new Set());

  const effectiveBackupCompanyId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
  const effectiveBackupCompanyName = activeCompany?.name || effectiveBackupCompanyId;

  const buildCurrentCompanyBackupDataset = useCallback((): CompanyBackupDataset => {
    return {
      assets,
      ppmRegimes,
      checklistTemplates: customChecklistTemplates,
      documents: complianceDocuments,
      contractors,
      callouts,
      reactiveJobs,
      purchaseOrders,
      costCodes,
      contractorLinks,
      contractorSubmissions,
      teamMembers,
      changeLogs: sessionChanges,
    };
  }, [
    assets,
    ppmRegimes,
    customChecklistTemplates,
    complianceDocuments,
    contractors,
    callouts,
    reactiveJobs,
    purchaseOrders,
    costCodes,
    contractorLinks,
    contractorSubmissions,
    teamMembers,
    sessionChanges,
  ]);

  const currentCompanyBackupCounts = useMemo(
    () => buildCompanyBackupCounts(buildCurrentCompanyBackupDataset()),
    [buildCurrentCompanyBackupDataset]
  );

  const buildCurrentCompanyBackupDatasetRef = useRef(buildCurrentCompanyBackupDataset);
  buildCurrentCompanyBackupDatasetRef.current = buildCurrentCompanyBackupDataset;

  const refreshCompanyBackups = useCallback(async () => {
    if (!isAdmin && !isDemoMode) return;
    setIsLoadingCompanyBackups(true);
    try {
      if (isDemoMode) {
        const seeded = await ensureDemoCompanyBackups({
          companyId: effectiveBackupCompanyId,
          companyName: DEMO_COMPANY_RECORD.name,
          companyCode: DEMO_COMPANY_RECORD.code,
          data: buildCurrentCompanyBackupDatasetRef.current(),
        });
        setCompanyBackups(seeded);
      } else {
        const list = await listCompanyBackups(effectiveBackupCompanyId, { isDemoMode: false });
        setCompanyBackups(list);
      }
    } catch (err) {
      console.warn('Could not load company backups:', err);
    } finally {
      setIsLoadingCompanyBackups(false);
    }
  }, [effectiveBackupCompanyId, isAdmin, isDemoMode]);

  useEffect(() => {
    if ((!isAdmin && !isDemoMode) || (!isDemoMode && !isCompanyScopeReady)) {
      setCompanyBackups([]);
      return;
    }
    void refreshCompanyBackups();
  }, [isAdmin, isDemoMode, isCompanyScopeReady, refreshCompanyBackups]);

  // Silent daily auto-backup once per day per company when a Company Admin opens the app
  useEffect(() => {
    if (
      isDemoMode ||
      !user ||
      !isAdmin ||
      !isCompanyScopeReady ||
      isImpersonating ||
      isLoadingCompanyBackups ||
      isCreatingCompanyBackup ||
      cloudSyncStatus === 'quota_exceeded'
    ) {
      return;
    }
    const hasAnyData =
      assets.length > 0 ||
      contractors.length > 0 ||
      callouts.length > 0 ||
      teamMembers.length > 0;
    if (!hasAnyData) return;

    const now = new Date();
    const todayKey = `${effectiveBackupCompanyId}::${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (autoDailyBackupCheckedRef.current.has(todayKey)) return;

    if (!shouldRunAutoDailyCompanyBackup(companyBackups, now)) {
      autoDailyBackupCheckedRef.current.add(todayKey);
      return;
    }

    autoDailyBackupCheckedRef.current.add(todayKey);
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await createCompanyBackup({
            companyId: effectiveBackupCompanyId,
            companyName: effectiveBackupCompanyName,
            companyCode: activeCompany?.code,
            createdBy: `Auto Daily (${currentIdentity})`,
            trigger: 'auto_daily',
            data: buildCurrentCompanyBackupDataset(),
            isDemoMode: false,
          });
          setCompanyBackups(res.backups);
        } catch (err) {
          console.warn('Silent daily auto-backup skipped:', err);
        }
      })();
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [
    isDemoMode,
    user,
    isAdmin,
    isCompanyScopeReady,
    isImpersonating,
    isLoadingCompanyBackups,
    isCreatingCompanyBackup,
    cloudSyncStatus === 'quota_exceeded',
    assets.length,
    contractors.length,
    callouts.length,
    teamMembers.length,
    companyBackups,
    effectiveBackupCompanyId,
    effectiveBackupCompanyName,
    activeCompany?.code,
    currentIdentity,
    buildCurrentCompanyBackupDataset,
  ]);

  const handleCreateCompanyBackupNow = useCallback(async () => {
    if (!isAdmin && !isDemoMode) {
      throw new Error('Only a Company Administrator can create database backups.');
    }
    setIsCreatingCompanyBackup(true);
    try {
      const res = await createCompanyBackup({
        companyId: effectiveBackupCompanyId,
        companyName: effectiveBackupCompanyName,
        companyCode: activeCompany?.code,
        createdBy: currentIdentity || currentUserDisplayName || 'Company Admin',
        trigger: 'manual',
        data: buildCurrentCompanyBackupDataset(),
        isDemoMode,
      });
      setCompanyBackups(res.backups);
      recordSessionChange(
        'create',
        'Company Database Backup Created',
        `Saved full backup "${res.created.fileName}" (${res.created.counts.assets} assets, ${res.created.counts.ppmRegimes} PPM regimes, ${res.created.counts.contractors} contractors, ${res.created.counts.purchaseOrders} POs, ${res.created.counts.documents} docs).${res.prunedCount > 0 ? ` Rotated out ${res.prunedCount} older slot(s) to keep latest 3.` : ''}`,
        {
          userName: currentIdentity,
          companyId: effectiveBackupCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    } finally {
      setIsCreatingCompanyBackup(false);
    }
  }, [
    isAdmin,
    isDemoMode,
    effectiveBackupCompanyId,
    effectiveBackupCompanyName,
    activeCompany?.code,
    currentIdentity,
    currentUserDisplayName,
    buildCurrentCompanyBackupDataset,
  ]);

  const handleDownloadCompanyBackup = useCallback(
    async (record: CompanyBackupRecord) => {
      const payload = await loadCompanyBackupPayload(record);
      triggerBackupJsonDownload(payload);
      recordSessionChange(
        'export',
        `Company Backup Downloaded: ${record.fileName}`,
        `Downloaded full database backup from ${new Date(record.createdAt).toLocaleString('en-GB')}.`,
        {
          userName: currentIdentity,
          companyId: effectiveBackupCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [currentIdentity, effectiveBackupCompanyId, isDemoMode]
  );

  const handleExecuteCompanyRollback = useCallback(
    async (payload: CompanyFullBackupPayload, options: CompanyRollbackOptions) => {
      if (!isAdmin && !isDemoMode) {
        throw new Error('Only a Company Administrator can roll back the company database.');
      }
      const targetCompanyId = effectiveBackupCompanyId;
      const shouldSyncCloud = !isDemoMode && Boolean(user) && cloudSyncStatus !== 'quota_exceeded';

      // 1. Optional pre-rollback safety backup so even the rollback itself can be reversed
      if (options.saveSafetyBackupFirst) {
        const safety = await createCompanyBackup({
          companyId: targetCompanyId,
          companyName: effectiveBackupCompanyName,
          companyCode: activeCompany?.code,
          createdBy: currentIdentity || 'Company Admin',
          trigger: 'pre_rollback',
          note: `Auto safety snapshot before rolling back to ${payload.meta.fileName}`,
          data: buildCurrentCompanyBackupDataset(),
          isDemoMode,
        });
        setCompanyBackups(safety.backups);
      }

      const modules = new Set(options.modules);
      const data = payload.data;
      const restoredSummary: string[] = [];

      if (modules.has('assets_ppm')) {
        const nextAssets = Array.isArray(data.assets) ? data.assets : [];
        const nextRegimes = Array.isArray(data.ppmRegimes) ? data.ppmRegimes : [];
        lastPersistedAssetsRef.current = nextAssets;
        setAssets(nextAssets);
        setPpmRegimes(nextRegimes);
        if (!isDemoMode) {
          clearPurgedSentinel(targetCompanyId);
          saveAssetsToStorage(nextAssets, targetCompanyId);
          saveLocalPpmRegimes(nextRegimes, targetCompanyId);
        }
        if (shouldSyncCloud) {
          await seedAssetsToCloud(nextAssets, currentIdentity, targetCompanyId);
          await seedPpmSchedulesToCloud(
            extractPpmScheduleItems(nextAssets),
            targetCompanyId
          );
          await Promise.all(
            nextRegimes.map((r) =>
              savePpmRegimeToCloud({ ...r, orgId: targetCompanyId }, targetCompanyId).catch(() => {})
            )
          );
        }
        restoredSummary.push(`Assets (${nextAssets.length}) & PPM Regimes (${nextRegimes.length})`);
      }

      if (modules.has('contractors')) {
        const nextContractors = Array.isArray(data.contractors) ? data.contractors : [];
        setContractors(nextContractors);
        if (!isDemoMode) {
          saveContractorsToStorage(nextContractors, targetCompanyId);
        }
        if (shouldSyncCloud) {
          await seedContractorsToCloud(nextContractors, targetCompanyId);
        }
        restoredSummary.push(`Contractors (${nextContractors.length})`);
      }

      if (modules.has('callouts_reactive')) {
        const nextCallouts = Array.isArray(data.callouts) ? data.callouts : [];
        const nextReactive = (Array.isArray(data.reactiveJobs)
          ? data.reactiveJobs
          : []) as ReactiveBreakdownJob[];
        setCallouts(nextCallouts);
        setReactiveJobs(nextReactive);
        if (!isDemoMode) {
          saveCalloutsToStorage(nextCallouts, targetCompanyId);
          saveLocalReactiveJobs(targetCompanyId, nextReactive);
        }
        if (shouldSyncCloud) {
          await seedCalloutsToCloud(nextCallouts, targetCompanyId);
          if (nextReactive.length > 0) {
            await seedReactiveJobsBatchToCloud(targetCompanyId, nextReactive).catch(() => {});
          }
        }
        restoredSummary.push(
          `Callouts (${nextCallouts.length}) & Reactive Jobs (${nextReactive.length})`
        );
      }

      if (modules.has('finance')) {
        const nextPos = Array.isArray(data.purchaseOrders) ? data.purchaseOrders : [];
        const nextCodes = Array.isArray(data.costCodes) ? data.costCodes : [];
        setPurchaseOrders(nextPos);
        setCostCodes(nextCodes);
        if (!isDemoMode) {
          saveLocalPurchaseOrders(nextPos, targetCompanyId);
          saveLocalCostCodes(nextCodes, targetCompanyId);
        }
        if (shouldSyncCloud) {
          await Promise.all([
            ...nextPos.map((po) =>
              savePurchaseOrderToCloud({ ...po, orgId: targetCompanyId }, targetCompanyId).catch(
                () => {}
              )
            ),
            ...nextCodes.map((cc) =>
              saveCostCodeToCloud({ ...cc, orgId: targetCompanyId }, targetCompanyId).catch(() => {})
            ),
          ]);
        }
        restoredSummary.push(`POs (${nextPos.length}) & Budgets (${nextCodes.length})`);
      }

      if (modules.has('documents_checklists')) {
        const nextDocs = Array.isArray(data.documents) ? data.documents : [];
        const nextChecklists = Array.isArray(data.checklistTemplates)
          ? data.checklistTemplates
          : [];
        setComplianceDocuments(nextDocs);
        setCustomChecklistTemplates(nextChecklists);
        if (!isDemoMode) {
          saveLocalComplianceDocuments(nextDocs, targetCompanyId);
          saveLocalChecklistTemplates(nextChecklists, targetCompanyId);
        }
        if (shouldSyncCloud) {
          await Promise.all([
            ...nextDocs.map((docItem) =>
              saveComplianceDocumentToCloud(
                { ...docItem, orgId: targetCompanyId },
                targetCompanyId
              ).catch(() => {})
            ),
            ...nextChecklists.map((tpl) =>
              saveChecklistTemplateToCloud(
                { ...tpl, orgId: targetCompanyId },
                targetCompanyId
              ).catch(() => {})
            ),
          ]);
        }
        restoredSummary.push(
          `Documents (${nextDocs.length}) & Checklists (${nextChecklists.length})`
        );
      }

      if (modules.has('contractor_portal')) {
        const nextLinks = Array.isArray(data.contractorLinks) ? data.contractorLinks : [];
        const nextSubs = Array.isArray(data.contractorSubmissions)
          ? data.contractorSubmissions
          : [];
        setContractorLinks(nextLinks);
        setContractorSubmissions(nextSubs);
        if (!isDemoMode) {
          saveLocalContractorLinks(nextLinks, targetCompanyId);
          saveLocalContractorSubmissions(nextSubs, targetCompanyId);
        }
        if (shouldSyncCloud) {
          await Promise.all([
            ...nextLinks.map((lnk) =>
              saveContractorLinkToCloud({ ...lnk, orgId: targetCompanyId }, targetCompanyId).catch(
                () => {}
              )
            ),
            ...nextSubs.map((sub) =>
              saveContractorSubmissionReviewToCloud(
                { ...sub, orgId: targetCompanyId },
                targetCompanyId
              ).catch(() => {})
            ),
          ]);
        }
        restoredSummary.push(
          `Contractor Links (${nextLinks.length}) & Submissions (${nextSubs.length})`
        );
      }

      if (modules.has('team_users')) {
        const nextMembers = Array.isArray(data.teamMembers) ? data.teamMembers : [];
        setTeamMembers(nextMembers);
        if (!isDemoMode) {
          saveTeamMembersToStorage(nextMembers, targetCompanyId);
        }
        if (shouldSyncCloud) {
          await seedTeamMembersToCloud(nextMembers, targetCompanyId);
        }
        restoredSummary.push(`Team Members (${nextMembers.length})`);
      }

      if (modules.has('changelog')) {
        const nextLogs = Array.isArray(data.changeLogs) ? data.changeLogs : [];
        setSessionChanges(nextLogs);
        if (!isDemoMode) {
          saveSessionChanges(nextLogs, targetCompanyId);
        }
        if (shouldSyncCloud && nextLogs.length > 0) {
          await seedChangeLogsToCloud(nextLogs, targetCompanyId);
        }
        restoredSummary.push(`Change Log (${nextLogs.length})`);
      }

      setSelectedIds([]);
      setFilters(INITIAL_FILTERS);
      setLastSaved(new Date());

      recordSessionChange(
        'reset',
        `Database Rolled Back from ${payload.meta.fileName}`,
        `Restored ${restoredSummary.join(', ')} from backup created ${new Date(
          payload.meta.createdAt
        ).toLocaleString('en-GB')}.${
          options.saveSafetyBackupFirst ? ' Pre-rollback safety backup saved first.' : ''
        }`,
        {
          count: restoredSummary.length,
          userName: currentIdentity,
          companyId: targetCompanyId,
          skipPersistence: isDemoMode,
        }
      );

      await refreshCompanyBackups();
    },
    [
      isAdmin,
      isDemoMode,
      effectiveBackupCompanyId,
      effectiveBackupCompanyName,
      user,
      cloudSyncStatus,
      activeCompany?.code,
      currentIdentity,
      buildCurrentCompanyBackupDataset,
      refreshCompanyBackups,
    ]
  );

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

  // Automated daily database snapshot with current date as file name (only while authenticated, never in demo mode)
  useEffect(() => {
    if (!isDemoMode && user && assets.length > 0) {
      checkAndTriggerDailyAutoSnapshot({
        assets,
        contractors,
        callouts: linkedCallouts,
        changeLogs: sessionChanges,
        userEmail: user.email,
      });
    }
  }, [isDemoMode, assets.length, contractors.length, linkedCallouts.length, user]);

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
    setPassportInitialTab('overview');
    setPassportHighlightCalloutId(null);
    setPassportHighlightReactiveJobId(null);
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

  // Debounced Sync to localStorage (strictly disabled in Interactive Live Demo mode or unauthenticated state)
  useEffect(() => {
    if (isDemoMode || !user || !isCompanyScopeReady) return;
    if (lastPersistedAssetsRef.current === assets) return;
    const targetCompanyId = activeCompanyId;
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      saveAssetsToStorage(assets, targetCompanyId);
      lastPersistedAssetsRef.current = assets;
      setLastSaved(new Date());
      setSaveStatus('saved');
    }, 400);
    return () => clearTimeout(timer);
  }, [assets, activeCompanyId, isDemoMode, user, isCompanyScopeReady]);

  // Dynamic unique building list strictly isolated to the active company's own assets
  const LEGACY_DEFAULT_EXCLUDED_BUILDINGS = useMemo(
    () => new Set(['Goodenough Club', 'Mecklenburgh Square Grounds', 'Estate Overheads', 'London House Kitchen']),
    []
  );

  const buildings = useMemo(() => {
    const set = new Set<string>();
    const applyLegacyExclusions = activeCompanyId === DEFAULT_COMPANY_ID;
    for (const a of assets) {
      const b = (a.building || '').trim();
      if (!b || isUnassignedBuilding(b)) continue;
      if (applyLegacyExclusions && LEGACY_DEFAULT_EXCLUDED_BUILDINGS.has(b)) continue;
      set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets, activeCompanyId, LEGACY_DEFAULT_EXCLUDED_BUILDINGS]);

  // Hydrate per-company white-labeled QR portal branding strictly scoped to activeCompanyId
  useEffect(() => {
    const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    const companyName = isDemoMode
      ? DEMO_COMPANY_RECORD.name
      : activeCompany?.name || DEFAULT_COMPANY_NAME;

    if (isDemoMode) {
      const demoBranding = buildDefaultTenantBranding(targetTenantId, companyName, buildings);
      registerLocalTenantBranding(demoBranding);
      setTenantBranding(demoBranding);
      return;
    }

    const localBranding = loadLocalTenantBranding(targetTenantId, companyName, buildings);
    setTenantBranding(localBranding);

    if (!user || !isCompanyScopeReady || cloudSyncStatus === 'quota_exceeded') return;
    let cancelled = false;
    fetchTenantBranding(targetTenantId, companyName, buildings, {
      autoPublishIfMissing: isAdmin,
    })
      .then((loaded) => {
        if (!cancelled) {
          setTenantBranding(loaded);
        }
      })
      .catch(() => {
        // Keep local branding cache on transient offline errors
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeCompanyId,
    activeCompany?.name,
    buildings.join('|'),
    isDemoMode,
    isAdmin,
    user?.uid,
    isCompanyScopeReady,
    cloudSyncStatus === 'quota_exceeded',
  ]);

  const isPublicReportsViewActive =
    activeView === 'reactive' || activeView === 'callouts' || activeView === 'home';

  // Subscribe to company-scoped public QR fault reports (strictly isolated to activeCompanyId)
  useEffect(() => {
    if (isDemoMode) {
      setTenantPublicReports(loadLocalTenantPublicReports(DEMO_COMPANY_RECORD.id));
      return;
    }
    setTenantPublicReports(loadLocalTenantPublicReports(activeCompanyId));
    if (!user || !isCompanyScopeReady || cloudSyncStatus === 'quota_exceeded') return;
    if (!isPublicReportsViewActive) return;

    const unsubscribe = subscribeTenantPublicReports(
      activeCompanyId,
      (reports) => {
        setTenantPublicReports(reports);
      },
      () => {
        // Fallback to local cache if offline
      }
    );

    return () => unsubscribe();
  }, [
    activeCompanyId,
    isDemoMode,
    user?.uid,
    isCompanyScopeReady,
    isPublicReportsViewActive,
    cloudSyncStatus === 'quota_exceeded',
  ]);

  // Count of unassigned assets awaiting building/site allocation
  const unassignedCount = useMemo(() => {
    return assets.filter((a) => isUnassignedBuilding(a.building)).length;
  }, [assets]);

  // Count of PPM tasks scheduled in the current calendar month for the header tab badge
  const currentMonthPpmCount = useMemo(() => {
    return getCurrentMonthPpmCount(assets, new Date(), ppmRegimes);
  }, [assets, ppmRegimes]);

  const systems = useMemo(() => {
    const set = new Set<string>(STANDARD_ASSET_SYSTEMS);
    assets.forEach((a) => {
      if (a.assetSystem) set.add(toNaturalLanguageSystem(a.assetSystem));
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
  const handleFilterOverdueFromBanner = useCallback(() => {
    setActiveView('table');
    setFilters((prev) => ({
      ...prev,
      assetGroupFilter: 'physical_only',
      ppmDueStatus: 'overdue',
    }));
  }, []);

  const handleViewScheduleFromBanner = useCallback(() => {
    setActiveView('table');
  }, []);

  // Defer search query updates so keystrokes stay instantaneous while filtering large registers
  const deferredSearchQuery = useDeferredValue(filters.searchQuery);

  // Filtered Assets Pipeline
  const filteredAssets = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const q = deferredSearchQuery.toLowerCase().trim();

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

      // 6. Asset System filter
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
  }, [
    assets,
    deferredSearchQuery,
    filters.assetGroupFilter,
    filters.assetStatus,
    filters.ppmFrequency,
    filters.sfg20Tier,
    filters.bsriaRisk,
    filters.assetSystem,
    filters.sfg20Code,
    filters.building,
    filters.location,
    filters.ppmDueStatus,
    filters.assignedContractor,
  ]);

  // Selection handlers (memoized so AssetTable skips redundant re-renders)
  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    const filteredIdList = filteredAssets.map((a) => a.id);
    const filteredSet = new Set(filteredIdList);
    setSelectedIds((prev) => {
      const selectedSet = new Set(prev);
      const allSelected =
        filteredIdList.length > 0 && filteredIdList.every((id) => selectedSet.has(id));
      if (allSelected) {
        return prev.filter((id) => !filteredSet.has(id));
      }
      for (const id of filteredIdList) {
        selectedSet.add(id);
      }
      return Array.from(selectedSet);
    });
  }, [filteredAssets]);

  // Create new asset upon confirmation (works in-memory in JAM College Live Sandbox)
  const handleCreateAsset = (newAsset: AssetItem, options?: { openQR?: boolean; addAnother?: boolean }) => {
    if (!requireAuthOrDemo('register new equipment')) return;
    if (!isDemoMode) {
      clearPurgedSentinel();
    }
    const sanitizedAsset: AssetItem = {
      ...newAsset,
      assetSystem: toNaturalLanguageSystem(newAsset.assetSystem),
      updatedAt: new Date().toISOString(),
    };

    // 1. Immediately merge the object into the main asset state (persisted via debounced auto-save when signed in)
    setAssets((prev) => [sanitizedAsset, ...prev]);

    // Cloud DB write-through (disabled in demo mode)
    if (!isDemoMode && user) {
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
      { assetCode: sanitizedAsset.assetCode, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Handle Confirm Clone
  const handleConfirmClone = (clonedAssets: AssetItem[]) => {
    if (clonedAssets.length === 0) return;
    if (!requireAuthOrDemo('clone equipment records')) return;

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
      { count: clonedAssets.length, assetCode: clonedAssets[0].assetCode, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);

    // Cloud DB write-through (disabled in demo mode)
    if (!isDemoMode && user) {
      seedAssetsToCloud(clonedAssets, currentIdentity).catch((err) => {
        console.error('Cloud clone seed error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }
  };

  // Save / Update asset
  const handleSaveAsset = (updatedAsset: AssetItem) => {
    if (!requireAuthOrDemo('save asset changes')) return;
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

    // Cloud DB write-through (disabled in demo mode)
    if (!isDemoMode && user) {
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
      { assetCode: sanitizedAsset.assetCode, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Update Maintenance & Callout Audit Trail Review Flag & Manager Note
  const handleUpdateAssetAuditReview = (
    asset: AssetItem,
    auditReviewStatus: AssetAuditReviewStatus,
    auditReviewNote: string
  ) => {
    if (!requireAuthOrDemo('update problem-asset review flags')) return;
    const nowIso = new Date().toISOString();
    const cleanedNote = auditReviewNote.trim().slice(0, 1000);
    const updatedAsset: AssetItem = {
      ...asset,
      auditReviewStatus,
      auditReviewNote: cleanedNote,
      auditReviewedAt: nowIso,
      auditReviewedBy: currentIdentity,
      updatedAt: nowIso,
    };

    setAssets((prev) => prev.map((a) => (a.id === updatedAsset.id ? updatedAsset : a)));

    if (!isDemoMode && user) {
      saveAssetToCloud(updatedAsset, currentIdentity).catch((err) => {
        console.error('Cloud save audit review error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    const statusLabelMap: Record<AssetAuditReviewStatus, string> = {
      none: 'Unflagged',
      watchlist: 'Watchlist',
      under_review: 'Under Review',
      replace_planned: 'Replace Planned',
      resolved: 'Resolved',
    };
    const logged = recordSessionChange(
      'update',
      `Audit Review Flag Updated: ${updatedAsset.assetCode}`,
      `Status: ${statusLabelMap[auditReviewStatus]}${cleanedNote ? ` • Note: ${cleanedNote}` : ''}`,
      { assetCode: updatedAsset.assetCode, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Delete single asset
  const handleDeleteAsset = (id: string) => {
    if (!requireAuthOrDemo('delete asset records')) return;
    const target = assets.find((a) => a.id === id);
    setAssets((prev) => prev.filter((a) => a.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));

    // Cloud DB write-through (disabled in demo mode)
    if (!isDemoMode && user) {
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
      { assetCode: target?.assetCode, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Quick update PPM
  const handleQuickUpdatePPM = (id: string, frequency: PPMFrequency, nextDue: string) => {
    if (!requireAuthOrDemo('update maintenance intervals')) return;
    const target = assets.find((a) => a.id === id);
    setAssets((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, ppmFrequency: frequency, nextDueDate: nextDue, updatedAt: new Date().toISOString() }
          : a
      )
    );

    // Cloud DB write-through (disabled in demo mode)
    if (!isDemoMode && user && target) {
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
      { assetCode: target?.assetCode, userName: currentIdentity, skipPersistence: isDemoMode }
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
    if (!requireAuthOrDemo('apply batch modifications')) return;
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

    if (!isDemoMode && user && changedItems.length > 0) {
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
      { count: batchCount, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Auto-dismiss PPM completion banner after 7 seconds
  useEffect(() => {
    if (!ppmCompletionNotice) return;
    const timer = window.setTimeout(() => {
      setPpmCompletionNotice(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [ppmCompletionNotice]);

  // Open single-asset Mark PPM Done modal (enabled live in JAM College sandbox)
  const handleOpenSinglePpmComplete = useCallback(
    (
      asset: AssetItem,
      defaultPerformedBy?: string,
      scheduledMonth?: string,
      groupLabel?: string,
      regimeOrId?: AssetPpmRegime | string
    ) => {
      const resolvedRegime =
        typeof regimeOrId === 'string'
          ? ppmRegimes.find((r) => r.id === regimeOrId) || null
          : regimeOrId || null;

      setPpmCompletionTarget({
        mode: 'single',
        assets: [asset],
        title: resolvedRegime
          ? `Mark PPM Done · ${asset.assetCode} (${resolvedRegime.regimeName})`
          : `Mark PPM Done · ${asset.assetCode}`,
        subtitle: resolvedRegime
          ? `${resolvedRegime.frequency} regime · ${asset.assetDescription || asset.assetSystem}`
          : asset.assetDescription || asset.assetSystem,
        defaultPerformedBy:
          defaultPerformedBy || resolvedRegime?.assignedTo || asset.assignedTo || currentIdentity,
        scheduledMonth,
        groupLabel,
        regime: resolvedRegime,
      });
    },
    [currentIdentity, ppmRegimes]
  );

  // Open grouped / bulk Mark PPM Done modal (enabled live in JAM College sandbox)
  const handleOpenBulkPpmComplete = useCallback(
    (target: PpmCompletionTarget, _demoActionLabel: string) => {
      if (target.assets.length === 0) return;
      setPpmCompletionTarget(target);
    },
    []
  );

  // Open grouped Mark PPM Done from a Monthly PPM Schedule servicing company group
  const handleCompletePpmGroup = useCallback(
    (group: MonthlyContractorGroup, monthLabel: string, monthId?: string) => {
      const seen = new Set<string>();
      const uniqueAssets: AssetItem[] = [];
      const remainingIds: string[] = [];
      for (const entry of group.entries) {
        if (!seen.has(entry.asset.id)) {
          seen.add(entry.asset.id);
          uniqueAssets.push(entry.asset);
          if (!entry.isCompletedForMonth) {
            remainingIds.push(entry.asset.id);
          }
        }
      }
      if (uniqueAssets.length === 0) return;
      const preselectedIds =
        remainingIds.length > 0 ? remainingIds : uniqueAssets.map((a) => a.id);
      handleOpenBulkPpmComplete(
        {
          mode: 'bulk',
          assets: uniqueAssets,
          title: `Complete ${group.displayName} PPMs · ${monthLabel}`,
          subtitle:
            remainingIds.length > 0 && remainingIds.length < uniqueAssets.length
              ? `${remainingIds.length} remaining of ${uniqueAssets.length} scheduled assets in ${monthLabel}`
              : `${uniqueAssets.length} scheduled asset${uniqueAssets.length === 1 ? '' : 's'} in ${monthLabel}`,
          defaultPerformedBy:
            group.kind === 'unassigned' ? currentIdentity : group.displayName,
          initialSelectedAssetIds: preselectedIds,
          scheduledMonth: monthId,
          groupLabel: `${group.displayName} · ${monthLabel}`,
        },
        `mark ${group.displayName} PPMs as done`
      );
    },
    [currentIdentity, handleOpenBulkPpmComplete]
  );

  // Escalate an overdue/at-risk PPM asset or post-sign-off defect directly into a pre-filled Reactive/Contractor Job
  const handleEscalatePpmAsset = useCallback(
    (req: {
      asset: AssetItem;
      defaultAssignmentType?: CalloutAssignmentType;
      priority: CalloutPriority;
      description: string;
    }) => {
      setPreselectedAssetIdForCallout(req.asset.id);
      setNewJobDefaultType(req.defaultAssignmentType || 'contractor');
      setNewJobInitialContext({
        description: req.description,
        site: req.asset.building,
        location: req.asset.location,
        priority: req.priority,
      });
      setIsNewCalloutOpen(true);
    },
    []
  );

  // Open grouped Mark PPM Done from a Monthly PPM Schedule full-month or day batch
  const handleCompletePpmMonthBatch = useCallback(
    (monthAssets: AssetItem[], monthLabel: string, monthId?: string) => {
      const seen = new Set<string>();
      const uniqueAssets = monthAssets.filter((a) => {
        if (seen.has(a.id)) return false;
        seen.add(a.id);
        return true;
      });
      if (uniqueAssets.length === 0) return;
      const remainingIds = monthId
        ? uniqueAssets
            .filter((a) => !getAssetPpmCompletionForMonth(a, monthId).isCompleted)
            .map((a) => a.id)
        : uniqueAssets.map((a) => a.id);
      const preselectedIds =
        remainingIds.length > 0 ? remainingIds : uniqueAssets.map((a) => a.id);
      handleOpenBulkPpmComplete(
        {
          mode: 'bulk',
          assets: uniqueAssets,
          title: `Complete ${monthLabel} PPM Batch`,
          subtitle:
            remainingIds.length > 0 && remainingIds.length < uniqueAssets.length
              ? `${remainingIds.length} remaining of ${uniqueAssets.length} assets scheduled for ${monthLabel}`
              : `${uniqueAssets.length} asset${uniqueAssets.length === 1 ? '' : 's'} scheduled for ${monthLabel}`,
          defaultPerformedBy: currentIdentity,
          initialSelectedAssetIds: preselectedIds,
          scheduledMonth: monthId,
          groupLabel: monthLabel,
        },
        `mark ${monthLabel} PPM batch as done`
      );
    },
    [currentIdentity, handleOpenBulkPpmComplete]
  );

  // Open grouped Mark PPM Done from Contractors directory or Contractor Passport
  const handleCompleteContractorPpms = useCallback(
    (contractor: ContractorSupplier, linkedAssets: AssetItem[]) => {
      if (linkedAssets.length === 0) return;
      handleOpenBulkPpmComplete(
        {
          mode: 'bulk',
          assets: linkedAssets,
          title: `Complete PPMs · ${contractor.companyName}`,
          subtitle: `${linkedAssets.length} linked equipment asset${linkedAssets.length === 1 ? '' : 's'}`,
          defaultPerformedBy: contractor.companyName,
        },
        `mark PPMs done for ${contractor.companyName}`
      );
    },
    [handleOpenBulkPpmComplete]
  );

  // Persist single or grouped PPM completion, advance Next Due Dates (or quarantine on failure),
  // log maintenance history, auto-create remedials for every failed unit & sync assets + ppm_schedules to Firestore
  const handleConfirmPpmCompletion = useCallback(
    (payload: CompletePpmPayload) => {
      if (payload.assetIds.length === 0) return;
      if (!requireAuthOrDemo('mark PPMs as completed')) return;

      const targetIdSet = new Set(payload.assetIds);
      const nowIso = new Date().toISOString();
      const changedMap = new Map<string, AssetItem>();
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const effectiveTenantSlug =
        tenantBranding?.tenantSlug ||
        (isDemoMode ? 'jam-college' : activeCompanyId) ||
        'estates-portal';

      // 1. Advance target PPM regime(s) so syncAssetSummaryFromRegimes NEVER rolls back bulk completions!
      let nextRegimesSnapshot = [...ppmRegimes];
      const updatedRegimesToPersist: AssetPpmRegime[] = [];
      let primaryUpdatedRegime: AssetPpmRegime | null = null;

      if (payload.regimeId) {
        const matchedRegime = ppmRegimes.find((r) => r.id === payload.regimeId);
        if (matchedRegime) {
          const nextReg = applyPpmCompletionToRegime(matchedRegime, payload, nowIso);
          primaryUpdatedRegime = nextReg;
          updatedRegimesToPersist.push(nextReg);
          nextRegimesSnapshot = nextRegimesSnapshot.map((r) =>
            r.id === nextReg.id ? nextReg : r
          );
        }
      } else {
        // Bulk / grouped / monthly completion: advance the due/earliest active regime for each completed asset
        for (const assetId of payload.assetIds) {
          const assetActiveRegimes = nextRegimesSnapshot.filter(
            (r) => r.assetId === assetId && r.status !== 'Paused' && r.frequency !== 'None'
          );
          if (assetActiveRegimes.length === 0) continue;
          const matchingMonthRegimes = payload.scheduledMonth
            ? assetActiveRegimes.filter(
                (r) => r.nextDueDate && r.nextDueDate.startsWith(payload.scheduledMonth!)
              )
            : [];
          const regimesToAdvance =
            matchingMonthRegimes.length > 0
              ? matchingMonthRegimes
              : [
                  [...assetActiveRegimes].sort((a, b) =>
                    (a.nextDueDate || '9999-12-31').localeCompare(b.nextDueDate || '9999-12-31')
                  )[0],
                ];
          for (const reg of regimesToAdvance) {
            const nextReg = applyPpmCompletionToRegime(reg, payload, nowIso);
            updatedRegimesToPersist.push(nextReg);
            nextRegimesSnapshot = nextRegimesSnapshot.map((r) =>
              r.id === nextReg.id ? nextReg : r
            );
          }
        }
      }

      if (updatedRegimesToPersist.length > 0) {
        setPpmRegimes(nextRegimesSnapshot);
        for (const reg of updatedRegimesToPersist) {
          upsertCompanyPpmRegime(reg, {
            isDemoMode,
            companyId: effectiveOrgId,
          }).catch((err) => {
            console.error('Cloud PPM regime completion sync error:', err);
          });
        }
      }

      const failedAssetsForRemedials: AssetItem[] = [];
      const updatedAssetsList = assets.map((asset) => {
        if (!targetIdSet.has(asset.id)) return asset;
        const failedForAsset = isPpmInspectionFailed(payload, asset.id);
        if (failedForAsset) {
          failedAssetsForRemedials.push(asset);
        }
        let updated = applyPpmCompletionToAsset(asset, payload, nowIso);
        // Keep parent AssetItem summary aligned with earliest upcoming active regime if regimes exist
        const assetRegimes = nextRegimesSnapshot.filter((r) => r.assetId === asset.id);
        if (assetRegimes.length > 0) {
          updated = syncAssetSummaryFromRegimes(updated, assetRegimes);
        }
        changedMap.set(updated.id, updated);
        return updated;
      });

      const changedItems = Array.from(changedMap.values());
      if (changedItems.length === 0) return;

      setAssets(updatedAssetsList);

      // Keep open Asset Passport synchronized immediately
      setViewingPassportAsset((prev) =>
        prev && changedMap.has(prev.id) ? changedMap.get(prev.id)! : prev
      );

      // Clear completed items from Register multi-selection
      setSelectedIds((prev) => prev.filter((id) => !targetIdSet.has(id)));

      // Quota-safe Firestore sync (writes modified assets AND keeps ppm_schedules in sync)
      if (!isDemoMode && user) {
        seedAssetsToCloud(changedItems, currentIdentity).catch((err) => {
          console.error('Cloud PPM completion sync error:', err);
          setCloudSyncStatus('error');
          setCloudErrorMessage(err instanceof Error ? err.message : String(err));
        });
        seedPpmSchedulesToCloud(extractPpmScheduleItems(changedItems)).catch((err) => {
          console.warn('Cloud ppm_schedules sync warning:', err);
        });
      }

      // Failed-Statutory Quarantine & Auto-Remedial Work Orders:
      // Create a tracked remedial reactive job for EVERY failed unit so zero failures slip through!
      if (failedAssetsForRemedials.length > 0) {
        const failedStepLabels = (payload.checklistResults || [])
          .filter((r) => !r.passed)
          .map((r) => r.label)
          .slice(0, 5);
        for (const failedAsset of failedAssetsForRemedials) {
          const unitNote = payload.perAssetSignOffs?.[failedAsset.id]?.note?.trim();
          const detailParts = [
            `PPM Inspection Failure (${payload.regimeName || failedAsset.ppmFrequency})`,
            payload.certificateOutcome === 'Fail' ? 'Certificate Outcome: FAIL' : '',
            failedStepLabels.length > 0 ? `Failed checks: ${failedStepLabels.join('; ')}` : '',
            unitNote ? `Unit note: ${unitNote}` : '',
            payload.notes?.trim() ? `Notes: ${payload.notes.trim().slice(0, 240)}` : '',
          ].filter(Boolean);
          const isStat =
            failedAsset.sfg20Tier === 'Statutory' ||
            failedAsset.sfg20Tier === 'Mandatory';
          void createReactiveBreakdownJob(
            {
              tenantId: effectiveOrgId,
              tenantSlug: effectiveTenantSlug,
              source: 'manual',
              site: failedAsset.building || activeCompanyRecord?.name || 'Main Site',
              location: failedAsset.location || failedAsset.assetDescription || 'Plant Area',
              assetId: failedAsset.id,
              assetCode: failedAsset.assetCode,
              assetDescription: failedAsset.assetDescription,
              ppmRegimeId: payload.regimeId,
              ppmRegimeName: payload.regimeName || `${failedAsset.ppmFrequency} PPM`,
              category:
                (failedAsset.assetSystem || '').toLowerCase().includes('fire')
                  ? 'Fire/Safety'
                  : (failedAsset.assetSystem || '').toLowerCase().includes('elec')
                  ? 'Electrical'
                  : (failedAsset.assetSystem || '').toLowerCase().includes('water') ||
                    (failedAsset.assetSystem || '').toLowerCase().includes('plumb')
                  ? 'Plumbing'
                  : 'HVAC',
              urgency: isStat ? 'Urgent' : 'Routine',
              isStatutory: isStat,
              description: detailParts.join(' · ').slice(0, 1900),
              reporterName: `Auto-Remedial (${payload.performedBy})`,
              createdBy: currentIdentity || currentUserDisplayName || 'Estates Team',
            },
            { syncToCloud: !isDemoMode && Boolean(user) }
          )
            .then(({ job }) => {
              setReactiveJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)]);
            })
            .catch((err) => {
              console.warn('Auto-remedial reactive job creation warning:', err);
            });
        }
      }

      const modeLabel =
        payload.scheduleMode === 'fixed_schedule' ? 'Fixed Schedule' : 'From Completion';
      const completedLabel = formatShortUkDate(payload.completedDate);

      const notesSnippet = payload.notes.trim()
        ? ` • Notes: ${payload.notes.trim().slice(0, 180)}`
        : '';

      const checklistSnippet =
        payload.checklistResults && payload.checklistResults.length > 0
          ? ` • Checklist: ${payload.checklistResults.filter((r) => r.passed).length}/${payload.checklistResults.length} passed${
              payload.failedStepCount ? ` (${payload.failedStepCount} failed)` : ''
            }`
          : '';

      const quarantineSnippet =
        failedAssetsForRemedials.length > 0 && payload.holdNextDueOnFail !== false
          ? ` · ${failedAssetsForRemedials.length} failed unit${
              failedAssetsForRemedials.length === 1 ? '' : 's'
            } quarantined (Next Due held & auto-remedial logged)`
          : '';

      if (changedItems.length === 1) {
        const single = changedItems[0];
        const nextDueLabel = formatShortUkDate(primaryUpdatedRegime?.nextDueDate || single.nextDueDate);
        const regimeSuffix = payload.regimeName ? ` · ${payload.regimeName}` : '';
        const title = `${
          failedAssetsForRemedials.length > 0 ? 'PPM Failed / Quarantined' : 'PPM Completed'
        }: ${single.assetCode}${regimeSuffix}${payload.groupLabel ? ` (${payload.groupLabel})` : ''}`.slice(0, 290);
        const details = `${single.assetDescription ? `${single.assetDescription} • ` : ''}Logged on ${completedLabel} by ${payload.performedBy} (${payload.conditionFound}) • Next Due: ${nextDueLabel} (${modeLabel})${quarantineSnippet}${payload.workOrderNumber ? ` • WO: ${payload.workOrderNumber}` : ''}${checklistSnippet}${notesSnippet}`.slice(0, 3800);
        const logged = recordSessionChange(
          'update',
          title,
          details,
          { assetCode: single.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
        );
        setSessionChanges((prev) => [logged, ...prev]);
        setPpmCompletionNotice({
          count: 1,
          headline:
            failedAssetsForRemedials.length > 0
              ? `PPM Failed · ${single.assetCode} Quarantined & Remedial Logged`
              : `PPM Completed · ${single.assetCode}${regimeSuffix}`,
          detail:
            failedAssetsForRemedials.length > 0
              ? `Next Due held at ${nextDueLabel} pending remedial fix. Tracked remedial work order created automatically.`
              : `Logged ${completedLabel} by ${payload.performedBy} (${payload.conditionFound})${checklistSnippet} — Next Due moved to ${nextDueLabel}.`,
        });
      } else {
        const allCodes = changedItems.map((item) => item.assetCode).filter(Boolean);
        const maxInlineCodes = 30;
        const codesPreview =
          allCodes.length > maxInlineCodes
            ? `${allCodes.slice(0, maxInlineCodes).join(', ')} (+${allCodes.length - maxInlineCodes} more)`
            : allCodes.join(', ');
        const title = `Group PPM Completed${payload.groupLabel ? ` · ${payload.groupLabel}` : ''} (${changedItems.length} Assets)`.slice(0, 290);
        const details = `Logged ${changedItems.length} assets on ${completedLabel} by ${payload.performedBy} (${payload.conditionFound})${quarantineSnippet} • (${modeLabel})${payload.workOrderNumber ? ` • WO: ${payload.workOrderNumber}` : ''}${codesPreview ? ` • Assets: ${codesPreview}` : ''}${notesSnippet}`.slice(0, 3800);
        const logged = recordSessionChange(
          'batch_edit',
          title,
          details,
          { count: changedItems.length, userName: currentIdentity, skipPersistence: isDemoMode }
        );
        setSessionChanges((prev) => [logged, ...prev]);
        setPpmCompletionNotice({
          count: changedItems.length,
          headline: `${changedItems.length} PPMs Logged${
            failedAssetsForRemedials.length > 0
              ? ` (${failedAssetsForRemedials.length} Failed → Remedials Created)`
              : ''
          }`,
          detail: `Logged ${completedLabel} by ${payload.performedBy} (${payload.conditionFound})${quarantineSnippet || ` — Next Due Dates rolled forward (${modeLabel})`}.`,
        });
      }
    },
    [
      activeCompanyId,
      activeCompanyRecord?.name,
      activeCompanyRecord?.portalSlug,
      assets,
      currentIdentity,
      currentUserDisplayName,
      isDemoMode,
      ppmRegimes,
      requireAuthOrDemo,
      user,
    ]
  );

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

  // Ingestion from Excel / CSV (4-step CAFM Import Wizard with Smart Merge Upsert)
  const handleAssetsImported = (
    importedAssets: AssetItem[],
    isAppend: boolean,
    meta?: AssetImportCommitMeta
  ) => {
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
    const nextAssets = meta?.isFullFinalRegister
      ? normalized
      : isAppend
        ? [...assets, ...normalized]
        : normalized;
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

    const modeSummary = meta
      ? meta.mode === 'upsert'
        ? `Smart Merge: +${meta.createdCount} new, ${meta.updatedCount} updated, ${meta.unchangedCount} unchanged${meta.skippedCount > 0 ? `, ${meta.skippedCount} skipped` : ''}`
        : meta.mode === 'append'
          ? `Appended ${meta.createdCount} new assets from ${meta.fileName}`
          : `Replaced register with ${meta.createdCount} assets from ${meta.fileName}`
      : `${isAppend ? 'Appended to' : 'Replaced'} active CAFM register`;

    const affectedCount = meta
      ? meta.mode === 'upsert'
        ? meta.createdCount + meta.updatedCount
        : meta.createdCount
      : normalized.length;

    const logged = recordSessionChange(
      'update',
      `Imported Assets (${meta?.fileName || 'Spreadsheet'})`,
      modeSummary,
      { count: affectedCount || normalized.length, userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
    setRestoreSuccessNotice({
      title: meta?.mode === 'upsert'
        ? `Smart Merge Complete (+${meta.createdCount} New · ${meta.updatedCount} Updated)`
        : `Asset Register Ingested Successfully (${affectedCount} Assets)`,
      source: meta ? `${meta.fileName} (${meta.sheetName}) — ${modeSummary}` : modeSummary,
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

  // Export to Excel (dynamically loads xlsx bundle on demand)
  const activeCompanyDisplayName = isDemoMode
    ? 'JAM College Demo'
    : activeCompany?.name || DEFAULT_COMPANY_NAME;

  const handleExportAssetsScoped = async (
    scope: ExportScope,
    format: 'xlsx' | 'csv' | 'pdf' | 'ppm-matrix'
  ) => {
    const { resolveAssetsByScope, exportScopedAssetRegister } = await import('./utils/cafmDataEngine');
    const targetAssets = resolveAssetsByScope({
      scope,
      allAssets: assets,
      filteredAssets,
      selectedIds,
    });
    const scopeLabel =
      scope === 'selected' ? 'Selected' : scope === 'filtered' ? 'Filtered' : 'All';

    if (format === 'xlsx' || format === 'csv') {
      exportScopedAssetRegister({
        assets: targetAssets,
        format,
        companyName: activeCompanyDisplayName,
        scopeLabel,
      });
      return;
    }

    if (format === 'ppm-matrix') {
      const { exportPpmScheduleToExcel } = await import('./utils/ppmScheduleImporter');
      const slug = activeCompanyDisplayName.replace(/[^a-zA-Z0-9]+/g, '_');
      exportPpmScheduleToExcel(
        targetAssets,
        `${slug}_PPM_52Wk_Matrix_${scopeLabel}_${new Date().toISOString().split('T')[0]}.xlsx`
      );
      if (!isDemoMode) {
        const logged = recordSessionChange(
          'export',
          'Exported PPM Compliance Schedule & 52-Week Matrix',
          `Generated 52-week compliance schedule workbook for ${targetAssets.length} assets (${scopeLabel} scope)`,
          { count: targetAssets.length, userName: currentIdentity }
        );
        setSessionChanges((prev) => [logged, ...prev]);
      }
      return;
    }

    const filterClauses: string[] = [];
    if (isDemoMode) filterClauses.push('JAM College Live Demo Showcase');
    filterClauses.push(`Scope: ${scopeLabel} (${targetAssets.length} records)`);
    if (scope === 'filtered') {
      if (filters.building) filterClauses.push(`Building: ${filters.building}`);
      if (filters.assetSystem) filterClauses.push(`System: ${filters.assetSystem}`);
      if (filters.sfg20Code) filterClauses.push(`SFG20 Code: ${filters.sfg20Code}`);
      if (filters.sfg20Tier) filterClauses.push(`SFG20 Tier: ${filters.sfg20Tier}`);
      if (filters.bsriaRisk) filterClauses.push(`BSRIA Risk: ${filters.bsriaRisk}`);
      if (filters.ppmDueStatus && filters.ppmDueStatus !== 'all') filterClauses.push(`Due Status: ${filters.ppmDueStatus}`);
      if (filters.searchQuery) filterClauses.push(`Query: "${filters.searchQuery}"`);
    }

    const { generateAssetListPdf } = await import('./utils/pdfGenerator');
    generateAssetListPdf(targetAssets, filterClauses.join(' • '), {
      companyName: activeCompanyDisplayName,
    });
  };

  const handleExport = async () => {
    const scope: ExportScope =
      selectedIds.length > 0 ? 'selected' : filteredAssets.length > 0 ? 'filtered' : 'all';
    await handleExportAssetsScoped(scope, 'xlsx');
  };

  // Export PPM Compliance Schedule Workbook & 52-Week Matrix (.xlsx)
  const handleExportPpmSchedule = async () => {
    const scope: ExportScope =
      selectedIds.length > 0 ? 'selected' : filteredAssets.length > 0 ? 'filtered' : 'all';
    await handleExportAssetsScoped(scope, 'ppm-matrix');
  };

  // Export to CSV (dynamically loads parser on demand)
  const handleExportCsv = async () => {
    const scope: ExportScope =
      selectedIds.length > 0 ? 'selected' : filteredAssets.length > 0 ? 'filtered' : 'all';
    await handleExportAssetsScoped(scope, 'csv');
  };

  // Export to PDF Compliance Audit Report (dynamically loads jsPDF bundle on demand)
  const handleExportPdf = async () => {
    const scope: ExportScope =
      selectedIds.length > 0 ? 'selected' : filteredAssets.length > 0 ? 'filtered' : 'all';
    await handleExportAssetsScoped(scope, 'pdf');
  };

  // Monthly & Annual Governor / Board Compliance Pack Studio (Managers & Admins in live workspaces; enabled in Demo Sandbox)
  const handleOpenBoardPack = useCallback(() => {
    if (!canAccessBoardPack) return;
    setIsBoardPackOpen(false);
    setActiveView('board-presentations');
  }, [canAccessBoardPack]);

  const handleLogBoardPackActivity = useCallback(
    (action: 'presented' | 'exported_pdf', summary: string) => {
      if (isDemoMode || isRealSuperAdmin) return;
      const logged = recordSessionChange(
        action === 'exported_pdf' ? 'export' : 'update',
        action === 'exported_pdf'
          ? 'Exported Monthly Board Compliance Pack (PDF)'
          : 'Presented Live Monthly Board Compliance Pack',
        summary,
        { userName: currentIdentity, companyId: activeCompanyId }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [isDemoMode, isRealSuperAdmin, currentIdentity, activeCompanyId]
  );

  const handleExportCompliancePack = async (
    packType: CompliancePackType,
    format: 'xlsx' | 'csv' | 'pdf' = 'xlsx'
  ) => {
    const { exportCompliancePack } = await import('./utils/cafmDataEngine');
    const result = await exportCompliancePack({
      packType,
      format,
      assets,
      companyName: activeCompanyDisplayName,
    });
    if (!isDemoMode) {
      const logged = recordSessionChange(
        'export',
        `Exported ${result.packTitle} (${format.toUpperCase()})`,
        `Generated ${result.packTitle} for ${activeCompanyDisplayName} (${result.count} matching records)`,
        { count: result.count, userName: currentIdentity }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    }
  };

  const handleExportContractors = (format: 'xlsx' | 'csv') => {
    void import('./utils/cafmDataEngine').then(({ exportContractorsDirectory }) => {
      exportContractorsDirectory(contractors, format, activeCompanyDisplayName);
    });
  };

  const handleExportCallouts = (format: 'xlsx' | 'csv') => {
    void import('./utils/cafmDataEngine').then(({ exportCalloutsLog }) => {
      exportCalloutsLog(linkedCallouts, format, activeCompanyDisplayName);
    });
  };

  const handleDownloadAssetTemplate = (format: 'xlsx' | 'csv') => {
    void import('./utils/cafmDataEngine').then(({ downloadAssetRegisterTemplate }) => {
      downloadAssetRegisterTemplate(format, activeCompanyDisplayName);
    });
  };

  const handleOpenDataHub = useCallback((tab: DataHubTab = 'exports') => {
    setDataHubInitialTab(tab);
    setActiveView('data-hub');
  }, []);

  // Reset to default sample
  const handleOpenReset = () => {
    if (blockIfDemo('restore or reset the register database')) return;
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
      'Restored legacy system baseline dataset and default operational parameters',
      { userName: currentIdentity }
    );
    setSessionChanges((prev) => [logged, ...prev]);
    setRestoreSuccessNotice({
      title: 'Register Reset to Factory Baseline',
      source: 'Legacy Systems Baseline Template',
      assetsCount: def.length,
      contractorsCount: defContractors.length,
    });
  };

  // Batch delete assets
  const handleConfirmBatchDelete = () => {
    if (selectedIds.length === 0) return;
    if (!requireAuthOrDemo('batch delete assets')) return;
    const count = selectedIds.length;
    const idsToDelete = [...selectedIds];
    setAssets((prev) => prev.filter((a) => !idsToDelete.includes(a.id)));
    setSelectedIds([]);
    setIsBatchDeleteConfirmOpen(false);

    if (!isDemoMode && user) {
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
      { count, userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Contractor Management Handlers
  const handleSaveContractor = (contractor: ContractorSupplier) => {
    if (!requireAuthOrDemo('save contractor details')) return;
    const scopedContractor: ContractorSupplier = {
      ...contractor,
      orgId: contractor.orgId || activeCompanyId,
    };
    setContractors((prev) => {
      const exists = prev.some((c) => c.id === scopedContractor.id);
      const updated = exists
        ? prev.map((c) => (c.id === scopedContractor.id ? scopedContractor : c))
        : [scopedContractor, ...prev];
      if (!isDemoMode) {
        saveContractorsToStorage(updated);
        setCachedData(
          makeTenantCacheKey(activeCompanyId, 'contractors'),
          updated,
          REFERENCE_COLLECTION_TTL_MS
        );
      }
      return updated;
    });

    setViewingContractorPassport((prev) =>
      prev && prev.id === scopedContractor.id ? scopedContractor : prev
    );

    if (!isDemoMode && user) {
      saveContractorToCloud(scopedContractor, currentIdentity).catch((err) =>
        console.error('Cloud save contractor error:', err)
      );
    }

    setIsContractorModalOpen(false);
    setContractorToEdit(null);

    const logged = recordSessionChange(
      'update',
      `Contractor Saved: ${scopedContractor.companyName}`,
      `Trade: ${scopedContractor.tradeCategory} • Status: ${scopedContractor.status} • Emergency: ${scopedContractor.emergencyPhone}`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleSaveContractorContracts = (
    contractor: ContractorSupplier,
    nextContracts: ContractorContract[],
    auditAction: 'create' | 'edit' | 'renew' | 'delete',
    contractTitle: string
  ) => {
    if (!requireAuthOrDemo('manage contractor contracts')) return;

    const synced = syncContractorWithContracts(
      { ...contractor, orgId: contractor.orgId || activeCompanyId },
      nextContracts
    );

    setContractors((prev) => {
      const updated = prev.map((c) => (c.id === synced.id ? synced : c));
      if (!isDemoMode) {
        saveContractorsToStorage(updated);
        setCachedData(
          makeTenantCacheKey(activeCompanyId, 'contractors'),
          updated,
          REFERENCE_COLLECTION_TTL_MS
        );
      }
      return updated;
    });

    setViewingContractorPassport((prev) => (prev && prev.id === synced.id ? synced : prev));

    if (!isDemoMode && user) {
      saveContractorToCloud(synced, currentIdentity).catch((err) =>
        console.error('Cloud save contractor contracts error:', err)
      );
    }

    const changeType =
      auditAction === 'create' ? 'create' : auditAction === 'delete' ? 'delete' : 'update';
    const actionLabel =
      auditAction === 'create'
        ? 'Contract Added'
        : auditAction === 'renew'
        ? 'Contract Renewed'
        : auditAction === 'delete'
        ? 'Contract Deleted'
        : 'Contract Updated';

    const logged = recordSessionChange(
      changeType,
      `${actionLabel}: ${synced.companyName}`,
      `Agreement "${contractTitle}" • Active term: ${synced.contractStartDate || '—'} → ${synced.contractEndDate || 'No end date set'}`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleContractorStatusChange = (id: string, newStatus: ContractorStatus) => {
    if (!requireAuthOrDemo('update contractor status')) return;
    setContractors((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, status: newStatus, updatedAt: new Date().toISOString() } : c));
      if (!isDemoMode) {
        saveContractorsToStorage(updated);
        setCachedData(
          makeTenantCacheKey(activeCompanyId, 'contractors'),
          updated,
          REFERENCE_COLLECTION_TTL_MS
        );
      }
      return updated;
    });

    const target = contractors.find((c) => c.id === id);
    if (!isDemoMode && user && target) {
      saveContractorToCloud({ ...target, status: newStatus, updatedAt: new Date().toISOString() }, currentIdentity).catch((err) =>
        console.error('Cloud contractor status error:', err)
      );
    }

    const logged = recordSessionChange(
      'update',
      `Contractor Status Changed: ${target?.companyName || id}`,
      `Status updated to "${newStatus}"`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  const handleConfirmDeleteContractor = (contractorId?: string) => {
    if (!requireAuthOrDemo('remove contractor from directory')) return;
    const target = deletingContractor || (contractorId ? contractors.find((c) => c.id === contractorId) : null);
    if (!target) return;
    setContractors((prev) => {
      const updated = prev.filter((c) => c.id !== target.id);
      if (!isDemoMode) {
        saveContractorsToStorage(updated);
        setCachedData(
          makeTenantCacheKey(activeCompanyId, 'contractors'),
          updated,
          REFERENCE_COLLECTION_TTL_MS
        );
      }
      return updated;
    });
    setDeletingContractor(null);

    if (!isDemoMode && user) {
      deleteContractorFromCloud(target.id).catch((err) =>
        console.error('Cloud delete contractor error:', err)
      );
    }

    const logged = recordSessionChange(
      'delete',
      `Contractor Removed: ${target.companyName}`,
      `Trade: ${target.tradeCategory} • Account: ${target.accountNumber}`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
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

  // Callouts & Breakdown Defect Log Handlers (in-memory interactive in demo sandbox)
  const handleSaveCallout = (rawCallout: CalloutRecord) => {
    if (!requireAuthOrDemo('save contractor callout record')) return;
    const matchedAsset = findAssetForCallout(rawCallout, assets, { allowFallback: true });
    const callout: CalloutRecord = matchedAsset
      ? {
          ...rawCallout,
          assetId: matchedAsset.id,
          assetCode: matchedAsset.assetCode,
          assetDescription: matchedAsset.assetDescription || rawCallout.assetDescription,
          building: matchedAsset.building || rawCallout.building,
          location: matchedAsset.location || rawCallout.location,
          assetSystem: matchedAsset.assetSystem || rawCallout.assetSystem,
        }
      : rawCallout;

    setCallouts((prev) => {
      const exists = prev.some((c) => c.id === callout.id);
      const updated = exists
        ? prev.map((c) => (c.id === callout.id ? callout : c))
        : [callout, ...prev];
      if (!isDemoMode) {
        saveCalloutsToStorage(updated);
      }
      return updated;
    });

    if (!isDemoMode && user) {
      saveCalloutToCloud(callout, currentIdentity).catch((err) => {
        console.error('Cloud save callout error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    // Keep public asset QR duplicate-ticket notice aligned with live CAFM callouts
    const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    syncCalloutToPublicAssetAlert(targetTenantId, callout, !isDemoMode && Boolean(user)).catch(() => {
      // Non-blocking public alert sync
    });

    // Bi-directional sync: whenever a callout is assigned to the in-house engineering team
    // (or already linked to a Reactive Breakdown job), automatically create/update its
    // corresponding Reactive Breakdown Job so it appears immediately in the Reactive section & Engineer Mobile.
    const syncedReactiveId = getSyncedReactiveJobIdForCallout(callout.id);
    const existingLinkedReactive = reactiveJobs.find(
      (j) => j.id === syncedReactiveId || j.escalatedCalloutId === callout.id
    );
    const isInHouseAssigned =
      isInHouseCallout(callout) ||
      Boolean(callout.assignedEngineerId?.trim()) ||
      Boolean(callout.assignedEngineerName?.trim());

    if (isInHouseAssigned || existingLinkedReactive) {
      const syncedJob = buildReactiveJobFromCallout(
        callout,
        targetTenantId,
        tenantBranding.tenantSlug,
        {
          existingJob: existingLinkedReactive,
          teamMembers,
        }
      );
      setReactiveJobs((prev) => {
        const exists = prev.some((j) => j.id === syncedJob.id);
        const next = exists
          ? prev.map((j) => (j.id === syncedJob.id ? syncedJob : j))
          : [syncedJob, ...prev];
        next.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        if (!isDemoMode) {
          saveLocalReactiveJobs(targetTenantId, next);
        }
        return next;
      });
      if (!isDemoMode) {
        upsertReactiveJobFromCallout(syncedJob, {
          syncToCloud: Boolean(user) && cloudSyncStatus !== 'quota_exceeded',
        }).catch((err) => {
          console.warn('Could not sync in-house callout to reactive_jobs:', err);
        });
      }
    }

    setIsNewCalloutOpen(false);
    setCalloutToUpdate(null);

    const logged = recordSessionChange(
      'update',
      `Callout ${callout.referenceNumber} ${callout.status === 'closed' ? 'Closed' : callout.status === 'ongoing' ? 'Ongoing Defect' : 'Dispatched'}`,
      `${callout.assetCode} • ${callout.assignedEngineerName || callout.contractorName} • ${callout.defectDescription}`,
      { userName: currentIdentity, skipPersistence: isDemoMode }
    );
    setSessionChanges((prev) => [logged, ...prev]);
  };

  // Helper: mirror reactive breakdown job updates back to any linked Callout record
  const mirrorReactiveJobToLinkedCallout = useCallback(
    (updatedJob: ReactiveBreakdownJob) => {
      const targetCallout = callouts.find(
        (c) =>
          c.id === updatedJob.escalatedCalloutId ||
          getSyncedReactiveJobIdForCallout(c.id) === updatedJob.id
      );
      if (!targetCallout) return;

      const nextStatus: CalloutRecord['status'] =
        updatedJob.status === 'completed'
          ? 'closed'
          : updatedJob.status === 'ongoing'
          ? 'ongoing'
          : 'active';

      const mirroredCallout: CalloutRecord = {
        ...targetCallout,
        status: nextStatus,
        contractorAttended: updatedJob.status !== 'reported' || targetCallout.contractorAttended,
        isResolved: updatedJob.status === 'completed',
        resolvedDateTime:
          updatedJob.status === 'completed'
            ? updatedJob.completedAt || new Date().toISOString()
            : undefined,
        resolutionNotes:
          updatedJob.status === 'completed'
            ? updatedJob.completionSummary || targetCallout.resolutionNotes || 'Resolved via Reactive Board.'
            : targetCallout.resolutionNotes,
        assignedEngineerId: updatedJob.assignedEngineerId ?? targetCallout.assignedEngineerId,
        assignedEngineerName: updatedJob.assignedEngineerName ?? targetCallout.assignedEngineerName,
        attendingEngineerName:
          updatedJob.assignedEngineerName || targetCallout.attendingEngineerName,
        updatedAt: updatedJob.updatedAt || new Date().toISOString(),
        updatedBy: currentIdentity,
      };

      setCallouts((prev) => {
        const next = prev.map((c) => (c.id === mirroredCallout.id ? mirroredCallout : c));
        if (!isDemoMode) {
          saveCalloutsToStorage(next);
        }
        return next;
      });

      if (!isDemoMode && user && cloudSyncStatus !== 'quota_exceeded') {
        saveCalloutToCloud(mirroredCallout, currentIdentity).catch((err) => {
          console.warn('Could not mirror reactive job status back to callout:', err);
        });
      }
    },
    [callouts, currentIdentity, isDemoMode, user, cloudSyncStatus]
  );

  // Reactive / Breakdown Jobs CRUD & Timer Action Handlers
  const applyLocalReactiveJobUpdate = useCallback(
    (updated: ReactiveBreakdownJob) => {
      const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      setReactiveJobs((prev) => {
        const exists = prev.some((j) => j.id === updated.id);
        const next = exists
          ? prev.map((j) => (j.id === updated.id ? updated : j))
          : [updated, ...prev];
        next.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        if (!isDemoMode) {
          saveLocalReactiveJobs(targetTenantId, next);
        }
        return next;
      });
      mirrorReactiveJobToLinkedCallout(updated);
    },
    [isDemoMode, activeCompanyId, mirrorReactiveJobToLinkedCallout]
  );

  const shouldCloudSyncReactive = !isDemoMode && Boolean(user) && cloudSyncStatus !== 'quota_exceeded';

  const handleCreateReactiveJob = useCallback(
    async (input: CreateReactiveJobInput) => {
      if (!requireAuthOrDemo('log a reactive breakdown job')) return;
      const { job } = await createReactiveBreakdownJob(input, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(job);
      const logged = recordSessionChange(
        'create',
        `Reactive Job ${job.referenceNumber} Logged`,
        `${job.site} — ${job.location} • ${job.category} (${job.urgency})${job.assignedEngineerName ? ` • Assigned to ${job.assignedEngineerName}` : ''}`,
        { userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [requireAuthOrDemo, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode]
  );

  const handleAssignReactiveJob = useCallback(
    async (
      job: ReactiveBreakdownJob,
      engineer: { id?: string; username?: string; name: string } | null
    ) => {
      if (!requireAuthOrDemo('assign reactive breakdown job')) return;
      const updated = await assignReactiveJob(job, engineer, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} ${engineer ? 'Assigned' : 'Unassigned'}`,
        `${updated.site} — ${updated.location} • ${engineer ? `Assigned to ${engineer.name}` : 'Returned to unassigned queue'}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleClaimAndStartReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob) => {
      if (!requireAuthOrDemo('claim and start reactive job')) return;
      const updated = await claimAndStartReactiveJob(job, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} Claimed & Started`,
        `${updated.site} — ${updated.location} • Claimed by ${currentEngineerActor.name}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  // Atomic Open Pool claim (enforces allowEngineerSelfAssign, Routine, non-statutory, tradeTags & siteIds)
  const handleClaimOpenPoolJob = useCallback(
    async (job: ReactiveBreakdownJob, startImmediately = false) => {
      if (!requireAuthOrDemo('claim an Open Pool job')) return;
      const updated = await claimOpenPoolJobAtomically(job, rbacActor, {
        syncToCloud: shouldCloudSyncReactive,
        startImmediately,
      });
      applyLocalReactiveJobUpdate(updated);
      const logged = recordSessionChange(
        'update',
        `Open Pool Job ${updated.referenceNumber} Claimed`,
        `${updated.site} — ${updated.location} • Atomically claimed by ${rbacActor.displayName} at ${updated.claimedByEngineerAt || updated.updatedAt}.`,
        {
          assetCode: updated.assetCode,
          userName: rbacActor.displayName,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [requireAuthOrDemo, rbacActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, isDemoMode, activeCompanyId]
  );

  // Standard User 1-tap post-completion confirmation ("Fixed" / "Still an issue")
  const handleConfirmRequesterResolution = useCallback(
    async (
      job: ReactiveBreakdownJob,
      confirmation: 'fixed' | 'still_an_issue',
      note?: string
    ) => {
      if (!requireAuthOrDemo('confirm job resolution')) return;
      const updated = await confirmCompletedJobByRequester(
        job,
        confirmation,
        { uid: rbacActor.uid, name: rbacActor.displayName },
        note,
        { syncToCloud: shouldCloudSyncReactive }
      );
      applyLocalReactiveJobUpdate(updated);
      const logged = recordSessionChange(
        'update',
        `Requester Feedback on ${updated.referenceNumber}: ${confirmation === 'fixed' ? 'Confirmed Fixed' : 'Still an Issue'}`,
        `${updated.site} — ${updated.location} • Reported by ${rbacActor.displayName}${note ? ` · "${note}"` : ''}`,
        {
          assetCode: updated.assetCode,
          userName: rbacActor.displayName,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [requireAuthOrDemo, rbacActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, isDemoMode, activeCompanyId]
  );

  // Spares & Consumables Stock Register CRUD
  const handleSaveInventorySku = useCallback(
    async (sku: import('./types').InventorySkuItem) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const saved = await upsertInventorySku(
        { ...sku, updatedBy: currentIdentity || currentUserDisplayName || 'Estates Team' },
        { isDemoMode, companyId: effectiveOrgId }
      );
      setInventorySkus((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
    },
    [activeCompanyId, currentIdentity, currentUserDisplayName, isDemoMode]
  );

  const handleDeleteInventorySku = useCallback(
    async (skuId: string) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      await deleteInventorySku(skuId, { isDemoMode, companyId: effectiveOrgId });
      setInventorySkus((prev) => prev.filter((s) => s.id !== skuId));
    },
    [activeCompanyId, isDemoMode]
  );

  // Engineer barcode scan to consume spares/consumables on assigned job (auto-deducts stock + rolls up partsCost!)
  const handleConsumeBarcodeOnJob = useCallback(
    async (
      job: ReactiveBreakdownJob,
      entry: { code: string; label: string; quantity: number }
    ) => {
      if (!requireAuthOrDemo('consume parts barcode on job')) return;
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const stockResult = await consumeInventorySkuStock(
        inventorySkus,
        entry.code,
        entry.quantity,
        rbacActor.displayName,
        { isDemoMode, companyId: effectiveOrgId }
      );
      if (stockResult.updatedSku) {
        setInventorySkus((prev) =>
          prev.map((s) => (s.id === stockResult.updatedSku!.id ? stockResult.updatedSku! : s))
        );
        if (stockResult.isNowLowStock) {
          void dispatchWorkflowNotification(
            {
              eventType: 'low_stock_alert',
              severity: 'warning',
              title: `Low Stock Alert: ${stockResult.updatedSku.skuCode}`,
              message: `${stockResult.updatedSku.name} dropped to ${stockResult.updatedSku.quantityOnHand} ${stockResult.updatedSku.unit} (reorder level: ${stockResult.updatedSku.reorderLevel}) after consumption on ${job.referenceNumber}.`,
              entityType: 'reactive_job',
              entityId: job.id,
              entityRef: job.referenceNumber,
              actorName: rbacActor.displayName,
            },
            { isDemoMode, companyId: effectiveOrgId }
          ).then((n) => setTenantNotifications((prev) => [n, ...prev]));
        }
      }

      const updated = await recordBarcodeConsumptionOnJob(
        job,
        {
          code: stockResult.matchedSku?.skuCode || entry.code,
          label: stockResult.matchedSku?.name || entry.label,
          quantity: entry.quantity,
          unitCostGbp: stockResult.unitCostGbp > 0 ? stockResult.unitCostGbp : undefined,
        },
        {
          uid: rbacActor.uid,
          id: rbacActor.memberId,
          username: rbacActor.username,
          name: rbacActor.displayName,
        },
        { syncToCloud: shouldCloudSyncReactive }
      );
      applyLocalReactiveJobUpdate(updated);
      const logged = recordSessionChange(
        'update',
        `Consumable Scanned on ${updated.referenceNumber}: ${entry.code}`,
        `${entry.quantity}x ${stockResult.matchedSku?.name || entry.label} (${entry.code})${
          stockResult.lineCostGbp > 0 ? ` · £${stockResult.lineCostGbp.toFixed(2)}` : ''
        } consumed by ${rbacActor.displayName}.`,
        {
          assetCode: updated.assetCode,
          userName: rbacActor.displayName,
          companyId: effectiveOrgId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [
      requireAuthOrDemo,
      inventorySkus,
      rbacActor,
      shouldCloudSyncReactive,
      applyLocalReactiveJobUpdate,
      isDemoMode,
      activeCompanyId,
    ]
  );

  // Engineer before/after photo capture on assigned job
  const handleAttachBeforeAfterPhoto = useCallback(
    async (
      job: ReactiveBreakdownJob,
      slot: 'before' | 'after',
      dataUrl: string
    ) => {
      if (!requireAuthOrDemo('attach job photo')) return;
      const updated = await attachBeforeAfterPhotoOnJob(
        job,
        slot,
        dataUrl,
        {
          uid: rbacActor.uid,
          id: rbacActor.memberId,
          username: rbacActor.username,
          name: rbacActor.displayName,
        },
        { syncToCloud: shouldCloudSyncReactive }
      );
      applyLocalReactiveJobUpdate(updated);
    },
    [requireAuthOrDemo, rbacActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate]
  );

  // Standard User fault submission (returns created job for instant stepper display)
  const handleSubmitStandardUserFault = useCallback(
    async (
      input: Omit<CreateReactiveJobInput, 'tenantId' | 'tenantSlug' | 'source'>
    ): Promise<ReactiveBreakdownJob> => {
      const effectiveTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const { job } = await createReactiveBreakdownJob(
        {
          ...input,
          tenantId: effectiveTenantId,
          tenantSlug: activeCompany?.code?.toLowerCase() || effectiveTenantId,
          source: 'qr_portal',
          reporterUid: rbacActor.uid || rbacActor.memberId,
          reporterName: input.reporterName || rbacActor.displayName,
          reporterEmail: input.reporterEmail || rbacActor.email,
        },
        { syncToCloud: shouldCloudSyncReactive }
      );
      applyLocalReactiveJobUpdate(job);
      const logged = recordSessionChange(
        'create',
        `Self-Service Fault Logged: ${job.referenceNumber}`,
        `${job.site} — ${job.location} • ${job.category} • Submitted by ${rbacActor.displayName}`,
        {
          assetCode: job.assetCode,
          userName: rbacActor.displayName,
          companyId: effectiveTenantId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return job;
    },
    [isDemoMode, activeCompanyId, activeCompany, rbacActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate]
  );

  const handleLogEngineerFault = useCallback(
    async (input: Omit<CreateReactiveJobInput, 'tenantId' | 'tenantSlug' | 'source'>) => {
      const effectiveTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const { job } = await createReactiveBreakdownJob(
        {
          ...input,
          tenantId: effectiveTenantId,
          tenantSlug: activeCompany?.code?.toLowerCase() || effectiveTenantId,
          source: 'manual',
          reporterUid: rbacActor.uid || rbacActor.memberId,
          reporterName: input.reporterName || rbacActor.displayName,
        },
        { syncToCloud: shouldCloudSyncReactive }
      );
      applyLocalReactiveJobUpdate(job);
      const logged = recordSessionChange(
        'create',
        `Site Defect Logged: ${job.referenceNumber}`,
        `${job.site} — ${job.location} • ${job.category} (${job.urgency}) • Logged by ${rbacActor.displayName}`,
        {
          assetCode: job.assetCode,
          userName: rbacActor.displayName,
          companyId: effectiveTenantId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [isDemoMode, activeCompanyId, activeCompany, rbacActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate]
  );

  const handleStartReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob) => {
      if (!requireAuthOrDemo('start reactive job')) return;
      const updated = await startReactiveJob(job, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} In Progress`,
        `${updated.site} — ${updated.location} • Started by ${currentEngineerActor.name}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handlePauseReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob, reason: string, detail: string) => {
      if (!requireAuthOrDemo('pause reactive job')) return;
      const updated = await pauseReactiveJob(job, reason, detail, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} Paused`,
        `${updated.site} — ${updated.location} • Reason: ${reason}${detail ? ` (${detail})` : ''}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleResumeReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob) => {
      if (!requireAuthOrDemo('resume reactive job')) return;
      const updated = await resumeReactiveJob(job, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} Resumed`,
        `${updated.site} — ${updated.location} • Resumed by ${currentEngineerActor.name}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleAddReactiveJobNote = useCallback(
    async (job: ReactiveBreakdownJob, text: string) => {
      if (!requireAuthOrDemo('add reactive job note')) return;
      const updated = await addReactiveJobNote(job, text, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job Note Added: ${updated.referenceNumber}`,
        `${updated.site} — ${updated.location} • ${text.trim().slice(0, 240)}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleAddClientUpdateOnJob = useCallback(
    async (job: ReactiveBreakdownJob, message: string) => {
      if (!requireAuthOrDemo('send client update')) return;
      const updated = await addClientFacingUpdateToJob(
        job,
        message,
        {
          uid: currentEngineerActor.uid,
          name: currentEngineerActor.name,
          role: isAdmin || canManageJobs ? 'admin' : 'engineer',
        },
        { syncToCloud: shouldCloudSyncReactive }
      );
      applyLocalReactiveJobUpdate(updated);
    },
    [requireAuthOrDemo, currentEngineerActor, isAdmin, canManageJobs, shouldCloudSyncReactive, applyLocalReactiveJobUpdate]
  );

  const handleUpdateInternalNotesOnJob = useCallback(
    async (job: ReactiveBreakdownJob, internalNotes: string) => {
      if (!requireAuthOrDemo('save internal engineering notes')) return;
      const updated = await updateInternalNotesOnJob(job, internalNotes, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate]
  );

  const handleUpdatePermitToWorkOnJob = useCallback(
    async (
      job: ReactiveBreakdownJob,
      ptw: import('./types/reactiveJob').PermitToWorkRecord
    ) => {
      if (!requireAuthOrDemo('manage Permit-to-Work')) return;
      const updated = await updatePermitToWorkOnJob(job, ptw, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      const logged = recordSessionChange(
        'update',
        `Permit-to-Work ${ptw.status.toUpperCase()}: ${ptw.permitNumber} (${job.referenceNumber})`,
        `${ptw.permitTypes.join(', ')} · Issued by ${ptw.issuedBy}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleBulkAssignReactiveJobs = useCallback(
    async (
      targetJobs: ReactiveBreakdownJob[],
      engineer: { id?: string; username?: string; name: string } | null
    ) => {
      if (!requireAuthOrDemo('bulk reassign reactive jobs')) return;
      const updatedList = await bulkAssignReactiveJobs(
        targetJobs,
        engineer,
        currentEngineerActor,
        { syncToCloud: shouldCloudSyncReactive }
      );
      for (const updated of updatedList) {
        applyLocalReactiveJobUpdate(updated);
      }
      const logged = recordSessionChange(
        'batch_edit',
        `Bulk Reassigned ${updatedList.length} Reactive Jobs`,
        engineer
          ? `Assigned ${updatedList.length} job(s) to ${engineer.name}.`
          : `Returned ${updatedList.length} job(s) to Unassigned queue.`,
        {
          count: updatedList.length,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleCompleteReactiveJob = useCallback(
    async (
      job: ReactiveBreakdownJob,
      summary: string,
      closureMeta?: {
        failureCauseCode?: string;
        remedyCode?: string;
        customerSignOffName?: string;
      }
    ) => {
      if (!requireAuthOrDemo('complete reactive job')) return;
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const hourlyRate =
        typeof commercialVisibilitySettings.inHouseHourlyRateGbp === 'number' &&
        commercialVisibilitySettings.inHouseHourlyRateGbp > 0
          ? commercialVisibilitySettings.inHouseHourlyRateGbp
          : 45;
      const updated = await completeReactiveJob(job, summary, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
        failureCauseCode: closureMeta?.failureCauseCode,
        remedyCode: closureMeta?.remedyCode,
        customerSignOffName: closureMeta?.customerSignOffName,
        hourlyRateGbp: hourlyRate,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} Completed`,
        `${updated.site} — ${updated.location}${
          updated.failureCauseCode ? ` · Cause: ${updated.failureCauseCode}` : ''
        }${updated.inHouseLabourCost ? ` · Labour £${updated.inHouseLabourCost.toFixed(2)}` : ''} • ${
          updated.completionSummary || 'Resolved'
        }`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: effectiveOrgId,
          skipPersistence: isDemoMode,
        }
      );
      void dispatchWorkflowNotification(
        {
          eventType: 'job_completed',
          severity: 'info',
          title: `Completed: ${updated.referenceNumber}`,
          message: `${updated.site} · ${updated.location} resolved by ${currentEngineerActor.name}.`,
          entityType: 'reactive_job',
          entityId: updated.id,
          entityRef: updated.referenceNumber,
          actorName: currentEngineerActor.name,
        },
        { isDemoMode, companyId: effectiveOrgId, recipientEmail: updated.reporterEmail }
      ).then((n) => setTenantNotifications((prev) => [n, ...prev]));
    },
    [
      requireAuthOrDemo,
      isDemoMode,
      activeCompanyId,
      commercialVisibilitySettings.inHouseHourlyRateGbp,
      currentEngineerActor,
      shouldCloudSyncReactive,
      applyLocalReactiveJobUpdate,
      currentIdentity,
    ]
  );

  const handleReopenReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob, reason: string) => {
      if (!requireAuthOrDemo('reopen reactive job')) return;
      const updated = await reopenReactiveJob(job, reason, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Reactive Job ${updated.referenceNumber} Reopened`,
        `${updated.site} — ${updated.location} • Reason: ${reason || 'Follow-up required'}`,
        {
          assetCode: updated.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleLinkAssetToReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob, asset: AssetItem) => {
      if (!requireAuthOrDemo('link asset to reactive job')) return;
      const updated = await linkAssetToReactiveJob(job, asset, currentEngineerActor, {
        syncToCloud: shouldCloudSyncReactive,
      });
      applyLocalReactiveJobUpdate(updated);
      recordSessionChange(
        'update',
        `Asset Linked to Reactive Job ${updated.referenceNumber}`,
        `Linked ${asset.assetCode} (${asset.assetDescription}) in ${asset.building} to breakdown ticket ${updated.referenceNumber}.`,
        {
          assetCode: asset.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [requireAuthOrDemo, currentEngineerActor, shouldCloudSyncReactive, applyLocalReactiveJobUpdate, currentIdentity, isDemoMode, activeCompanyId]
  );

  const handleDeleteReactiveJob = useCallback(
    async (job: ReactiveBreakdownJob) => {
      if (!requireAuthOrDemo('delete reactive job')) return;
      const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      await deleteReactiveJob(targetTenantId, job.id, {
        syncToCloud: shouldCloudSyncReactive,
      });
      setReactiveJobs((prev) => {
        const next = prev.filter((j) => j.id !== job.id);
        if (!isDemoMode) {
          saveLocalReactiveJobs(targetTenantId, next);
        }
        return next;
      });
      const logged = recordSessionChange(
        'delete',
        `Reactive Job ${job.referenceNumber} Deleted`,
        `Removed breakdown ticket for ${job.site} — ${job.location}`,
        { userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [requireAuthOrDemo, isDemoMode, activeCompanyId, shouldCloudSyncReactive, currentIdentity]
  );

  const handleSeedRandomEngineersAndJobs = useCallback(async () => {
    const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    let addedEngineers = 0;
    let effectiveMembers = teamMembers;

    const hasActiveEngineer = teamMembers.some(
      (m) => m.role === 'engineer' && m.status !== 'suspended'
    );

    if (!hasActiveEngineer) {
      const existingHandles = new Set(teamMembers.map((m) => m.username.toLowerCase().trim()));
      const candidateEngineers =
        getDefaultEngineersForCompany(targetTenantId, currentIdentity).length > 0
          ? getDefaultEngineersForCompany(targetTenantId, currentIdentity)
          : buildSeedEngineersForCompany(targetTenantId, currentIdentity);
      const missingMembers = candidateEngineers.filter(
        (m) => !existingHandles.has(m.username.toLowerCase().trim())
      );

      if (missingMembers.length > 0) {
        addedEngineers = missingMembers.length;
        effectiveMembers = sortTeamMembers([...teamMembers, ...missingMembers]);
        setTeamMembers(effectiveMembers);
        if (!isDemoMode) {
          setTeamMembersRosterCleared(false, targetTenantId);
          saveTeamMembersToStorage(effectiveMembers, targetTenantId);
          if (user && cloudSyncStatus !== 'quota_exceeded') {
            await seedTeamMembersToCloud(missingMembers, targetTenantId).catch(() => {});
          }
        }
      }
    }

    const seededJobs = createSeedReactiveJobsForCompany(
      targetTenantId,
      tenantBranding.tenantSlug || 'estates-portal',
      buildings,
      assets,
      effectiveMembers
    );
    const existingIds = new Set(reactiveJobs.map((j) => j.id));
    const newJobs = seededJobs.filter((j) => !existingIds.has(j.id));
    if (newJobs.length > 0) {
      const mergedJobs = [...newJobs, ...reactiveJobs].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
      setReactiveJobs(mergedJobs);
      if (!isDemoMode) {
        saveLocalReactiveJobs(targetTenantId, mergedJobs);
        if (user && cloudSyncStatus !== 'quota_exceeded') {
          await seedReactiveJobsBatchToCloud(targetTenantId, newJobs).catch(() => {});
        }
      }
    }
    return { addedEngineers, addedJobs: newJobs.length };
  }, [
    isDemoMode,
    activeCompanyId,
    teamMembers,
    user,
    cloudSyncStatus,
    currentIdentity,
    tenantBranding.tenantSlug,
    buildings,
    assets,
    reactiveJobs,
  ]);

  const handlePublicReportSubmitted = useCallback((report: PublicReactiveReport) => {
    setTenantPublicReports((prev) => {
      const filtered = prev.filter((r) => r.id !== report.id);
      return [report, ...filtered];
    });
  }, []);

  const handleUpdatePublicReportStatus = useCallback(
    async (
      report: PublicReactiveReport,
      nextStatus: 'active' | 'ongoing' | 'closed',
      convertedCalloutId?: string
    ) => {
      const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      await updateTenantPublicReportStatus(targetTenantId, report, nextStatus, {
        convertedCalloutId,
        syncToCloud: !isDemoMode && Boolean(user),
      });
      setTenantPublicReports((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? {
                ...r,
                status: nextStatus,
                ...(convertedCalloutId ? { convertedCalloutId } : {}),
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );
      recordSessionChange(
        'update',
        `QR Portal Report ${report.referenceNumber} Marked ${nextStatus.toUpperCase()}`,
        `${report.site} — ${report.location} • ${report.category}${convertedCalloutId ? ' • Converted to Callout' : ''}`,
        {
          assetCode: report.assetCode,
          userName: currentIdentity,
          companyId: targetTenantId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [activeCompanyId, currentIdentity, isDemoMode, user]
  );

  const handleConvertPublicReportToCallout = useCallback(
    (report: PublicReactiveReport) => {
      if (!requireAuthOrDemo('dispatch callout from QR portal report')) return;
      const linkedAsset = findAssetForCallout(
        {
          id: report.id,
          referenceNumber: report.referenceNumber,
          assetId: report.assetId,
          assetCode: report.assetCode,
          assetDescription: report.assetDescription,
          building: report.site,
          location: report.location,
          tradeCategory: report.category,
          defectDescription: report.description,
        },
        assets,
        { allowFallback: true }
      );
      const assignInHouse =
        isInHouseAssigneeText(linkedAsset?.assignedTo) || contractors.length === 0;
      const fallbackContractor = !assignInHouse ? contractors[0] : undefined;
      const nowIso = new Date().toISOString();
      const newCallout: CalloutRecord = {
        id: `callout-qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        referenceNumber: report.referenceNumber,
        assetId: linkedAsset?.id || report.assetId || `qr-loc-${Date.now()}`,
        assetCode: linkedAsset?.assetCode || report.assetCode || 'QR-PORTAL',
        assetDescription:
          linkedAsset?.assetDescription ||
          report.assetDescription ||
          `${report.category} Fault — ${report.location}`,
        building: linkedAsset?.building || report.site || buildings[0] || 'Main Site',
        location: linkedAsset?.location || report.location || '',
        assignmentType: assignInHouse ? 'in_house' : 'contractor',
        contractorId: assignInHouse
          ? IN_HOUSE_CONTRACTOR_ID
          : fallbackContractor!.id,
        contractorName: assignInHouse
          ? IN_HOUSE_CONTRACTOR_NAME
          : fallbackContractor!.companyName,
        contractorPhone: assignInHouse
          ? 'Internal Estates Team'
          : fallbackContractor?.emergencyPhone || fallbackContractor?.officePhone || '',
        tradeCategory: report.category,
        calloutDateTime: report.createdAt || nowIso,
        loggedBy: report.reporterName
          ? `${report.reporterName} (QR Portal)`
          : `${currentIdentity} (QR Portal)`,
        priority: report.urgency === 'Urgent' ? 'Urgent' : 'Routine',
        defectDescription: report.description,
        status: 'active',
        contractorAttended: false,
        isResolved: false,
        updatedAt: nowIso,
        updatedBy: currentIdentity,
      };

      handleSaveCallout(newCallout);
      handleUpdatePublicReportStatus(report, 'ongoing', newCallout.id);
      setCalloutToUpdate(newCallout);
    },
    [
      assets,
      buildings,
      contractors,
      currentIdentity,
      handleSaveCallout,
      handleUpdatePublicReportStatus,
      requireAuthOrDemo,
    ]
  );

  const handleDeleteCallout = (id: string) => {
    if (!requireAuthOrDemo('delete callout record')) return;
    const target = callouts.find((c) => c.id === id);
    setCallouts((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      if (!isDemoMode) {
        saveCalloutsToStorage(updated);
      }
      return updated;
    });

    if (viewingCalloutDetail?.id === id) {
      setViewingCalloutDetail(null);
    }
    if (calloutToUpdate?.id === id) {
      setCalloutToUpdate(null);
    }

    if (!isDemoMode && user) {
      deleteCalloutFromCloud(id).catch((err) => {
        console.error('Cloud delete callout error:', err);
        setCloudSyncStatus('error');
        setCloudErrorMessage(err instanceof Error ? err.message : String(err));
      });
    }

    // Also clean up any auto-synced reactive job for this deleted callout
    const syncedReactiveId = getSyncedReactiveJobIdForCallout(id);
    if (reactiveJobs.some((j) => j.id === syncedReactiveId || j.escalatedCalloutId === id)) {
      const targetTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      setReactiveJobs((prev) => {
        const next = prev.filter((j) => j.id !== syncedReactiveId && j.escalatedCalloutId !== id);
        if (!isDemoMode) {
          saveLocalReactiveJobs(targetTenantId, next);
        }
        return next;
      });
      if (!isDemoMode && user && cloudSyncStatus !== 'quota_exceeded') {
        deleteReactiveJob(targetTenantId, syncedReactiveId, { syncToCloud: true }).catch(() => {});
      }
    }

    if (target) {
      const logged = recordSessionChange(
        'delete',
        `Callout ${target.referenceNumber} Deleted`,
        `Removed callout for ${target.assetCode} (${target.contractorName})`,
        { userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    }
  };

  const handleOpenNewCalloutForAsset = (assetId: string) => {
    setPreselectedAssetIdForCallout(assetId);
    setIsNewCalloutOpen(true);
  };

  // Private Per-User Personal Job Tracker Handlers (interactive in-memory in demo sandbox)
  const handleOpenNewPersonalJob = (stage: PersonalJobStage = 'aware') => {
    if (!requireAuthOrDemo('add a personal job')) return;
    setPersonalJobToEdit(null);
    setPersonalJobDefaultStage(stage);
    setPersonalJobDefaultAssignMode(false);
    setPersonalJobDefaultAssigneeMemberId(null);
    setIsPersonalJobModalOpen(true);
  };

  const handleOpenAssignPersonalJob = (
    stage: PersonalJobStage = 'aware',
    preselectedMemberId: string | null = null
  ) => {
    if (!requireAuthOrDemo('assign a job to a team member')) return;
    if (!canManageJobs) {
      handleOpenNewPersonalJob(stage);
      return;
    }
    setPersonalJobToEdit(null);
    setPersonalJobDefaultStage(stage);
    setPersonalJobDefaultAssignMode(true);
    setPersonalJobDefaultAssigneeMemberId(preselectedMemberId);
    setIsPersonalJobModalOpen(true);
  };

  const handleOpenEditPersonalJob = (job: PersonalJob) => {
    if (!requireAuthOrDemo('edit this personal job')) return;
    setPersonalJobToEdit(job);
    setPersonalJobDefaultStage(job.stage);
    setPersonalJobDefaultAssignMode(
      Boolean(job.assignedByUid && job.assignedByUid === effectivePersonalJobsOwnerUid)
    );
    setPersonalJobDefaultAssigneeMemberId(job.ownerMemberId || null);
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
    assigneeMemberId?: string;
  }) => {
    const actorUid = effectivePersonalJobsOwnerUid;
    if (!actorUid) return;
    const nowIso = new Date().toISOString();
    const existingOwn = jobData.id ? personalJobs.find((j) => j.id === jobData.id) : undefined;
    const existingAssigned = jobData.id
      ? assignedByMeJobs.find((j) => j.id === jobData.id)
      : undefined;
    const existing = existingOwn || existingAssigned;

    const requestedAssigneeId = jobData.assigneeMemberId?.trim();
    const targetMember =
      canManageJobs && requestedAssigneeId
        ? teamMembers.find(
            (m) =>
              m.status !== 'suspended' &&
              (m.id === requestedAssigneeId || sanitizeDocId(m.id) === sanitizeDocId(requestedAssigneeId))
          )
        : undefined;

    const isTargetSelf =
      !targetMember ||
      (activePersonalJobsMemberId && sanitizeDocId(targetMember.id) === activePersonalJobsMemberId) ||
      (targetMember.authUid && targetMember.authUid === actorUid);

    const isAssigningToOther =
      Boolean(targetMember && canManageJobs) &&
      (!isTargetSelf || Boolean(existing?.assignedByUid && existing.assignedByUid === actorUid));

    let jobRecord: PersonalJob;

    if (isAssigningToOther && targetMember) {
      const safeMemberId = sanitizeDocId(targetMember.id);
      const targetOwnerUid = isDemoMode
        ? `member_${safeMemberId}`
        : isImpersonating
        ? `impersonated_${activeCompanyId}_${targetMember.id}`
        : targetMember.authUid?.trim() || `member_${safeMemberId}`;

      jobRecord = {
        id: existing
          ? existing.id
          : sanitizeDocId(`JOB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
        companyId: activeCompanyId,
        ownerUid: targetOwnerUid,
        ownerName: targetMember.name,
        ownerMemberId: safeMemberId,
        ownerUsername: targetMember.username.toLowerCase().trim(),
        assignedByUid: existing?.assignedByUid || actorUid,
        assignedByName: existing?.assignedByName || currentUserDisplayName,
        title: jobData.title,
        stage: jobData.stage,
        priority: jobData.priority,
        dueDate: jobData.dueDate,
        notes: jobData.notes,
        linkedAssetId: jobData.linkedAssetId,
        linkedAssetCode: jobData.linkedAssetCode,
        linkedBuilding: jobData.linkedBuilding,
        linkedCalloutId: existing?.linkedCalloutId,
        linkedCalloutRef: existing?.linkedCalloutRef,
        linkedReactiveJobId: existing?.linkedReactiveJobId,
        linkedReactiveJobRef: existing?.linkedReactiveJobRef,
        linkedPoId: existing?.linkedPoId,
        linkedPoNumber: existing?.linkedPoNumber,
        linkedQuoteId: existing?.linkedQuoteId,
        linkedContractorId: existing?.linkedContractorId,
        linkedContractorName: existing?.linkedContractorName,
        createdAt: existing ? existing.createdAt : nowIso,
        updatedAt: nowIso,
        completedAt:
          jobData.stage === 'completed'
            ? existing?.stage === 'completed' && existing.completedAt
              ? existing.completedAt
              : nowIso
            : undefined,
      };

      setAssignedByMeJobs((prev) => {
        const existsInList = prev.some((j) => j.id === jobRecord.id);
        const updated = existsInList
          ? prev.map((j) => (j.id === jobRecord.id ? jobRecord : j))
          : [jobRecord, ...prev];
        const sorted = sortPersonalJobs(updated);
        if (!isDemoMode) {
          saveAssignedPersonalJobsByManager(actorUid, sorted, activeCompanyId);
        }
        return sorted;
      });

      // If this assigned job also belongs to the current user (e.g., manager reassigned to themselves), mirror in personalJobs
      const belongsToCurrentUser = isPersonalJobOwnedBy(
        jobRecord,
        actorUid,
        activePersonalJobsMemberId
      );
      if (belongsToCurrentUser || existingOwn) {
        setPersonalJobs((prev) => {
          const filtered = prev.filter((j) => j.id !== jobRecord.id);
          const nextList = belongsToCurrentUser ? [jobRecord, ...filtered] : filtered;
          const sorted = sortPersonalJobs(nextList);
          if (!isDemoMode) {
            savePersonalJobsForUser(actorUid, sorted, activeCompanyId, activePersonalJobsMemberId);
          }
          return sorted;
        });
      }

      if (isImpersonating) {
        if (existing?.ownerUid && existing.ownerUid !== jobRecord.ownerUid) {
          removePersonalJobFromUserStorage(
            existing.ownerUid,
            jobRecord.id,
            activeCompanyId,
            existing.ownerMemberId
          );
        }
        upsertPersonalJobForUserStorage(
          jobRecord.ownerUid,
          jobRecord,
          activeCompanyId,
          jobRecord.ownerMemberId
        );
      }

      if (!isDemoMode && !isImpersonating && user && cloudSyncStatus !== 'quota_exceeded') {
        savePersonalJobToCloud(jobRecord, jobRecord.ownerUid, activeCompanyId).catch((err) => {
          if (isFirestoreQuotaError(err)) {
            setCloudSyncStatus('quota_exceeded');
            return;
          }
          console.error('Cloud save assigned personal job error:', err);
        });
      }
      recordSessionChange(
        existing ? 'update' : 'create',
        `${existing ? 'Assigned Job Updated' : 'Job Assigned'}: ${jobRecord.title}`.slice(0, 290),
        `Assigned to ${jobRecord.ownerName} • Stage: ${jobRecord.stage} • Priority: ${jobRecord.priority}${jobRecord.dueDate ? ` • Due: ${jobRecord.dueDate}` : ''}`,
        {
          assetCode: jobRecord.linkedAssetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
      return;
    }

    // Saving own personal job (or editing a job assigned to the current user — preserving its original assignment metadata)
    jobRecord = {
      id: existing
        ? existing.id
        : sanitizeDocId(`JOB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      companyId: existing?.companyId || activeCompanyId,
      ownerUid: existing ? existing.ownerUid : actorUid,
      ownerName: existing ? existing.ownerName : currentUserDisplayName,
      ownerMemberId: existing?.ownerMemberId,
      ownerUsername: existing?.ownerUsername,
      assignedByUid: existing?.assignedByUid,
      assignedByName: existing?.assignedByName,
      title: jobData.title,
      stage: jobData.stage,
      priority: jobData.priority,
      dueDate: jobData.dueDate,
      notes: jobData.notes,
      linkedAssetId: jobData.linkedAssetId,
      linkedAssetCode: jobData.linkedAssetCode,
      linkedBuilding: jobData.linkedBuilding,
      linkedCalloutId: existing?.linkedCalloutId,
      linkedCalloutRef: existing?.linkedCalloutRef,
      linkedReactiveJobId: existing?.linkedReactiveJobId,
      linkedReactiveJobRef: existing?.linkedReactiveJobRef,
      linkedPoId: existing?.linkedPoId,
      linkedPoNumber: existing?.linkedPoNumber,
      linkedQuoteId: existing?.linkedQuoteId,
      linkedContractorId: existing?.linkedContractorId,
      linkedContractorName: existing?.linkedContractorName,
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
      const updated = existingOwn
        ? prev.map((j) => (j.id === jobRecord.id ? jobRecord : j))
        : [jobRecord, ...prev];
      const sorted = sortPersonalJobs(updated);
      if (!isDemoMode) {
        savePersonalJobsForUser(actorUid, sorted, activeCompanyId, activePersonalJobsMemberId);
      }
      return sorted;
    });

    if (existingAssigned) {
      setAssignedByMeJobs((prev) => {
        const sorted = sortPersonalJobs(prev.map((j) => (j.id === jobRecord.id ? jobRecord : j)));
        if (!isDemoMode) {
          saveAssignedPersonalJobsByManager(actorUid, sorted, activeCompanyId);
        }
        return sorted;
      });
    }

    if (!isDemoMode && !isImpersonating && user && cloudSyncStatus !== 'quota_exceeded') {
      savePersonalJobToCloud(jobRecord, jobRecord.ownerUid, activeCompanyId).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud save personal job error:', err);
      });
    }
    recordSessionChange(
      existing ? 'update' : 'create',
      `${existing ? 'Personal Job Updated' : 'Personal Job Created'}: ${jobRecord.title}`.slice(0, 290),
      `Stage: ${jobRecord.stage} • Priority: ${jobRecord.priority}${jobRecord.dueDate ? ` • Due: ${jobRecord.dueDate}` : ''}`,
      {
        assetCode: jobRecord.linkedAssetCode,
        userName: currentIdentity,
        companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
        skipPersistence: isDemoMode,
      }
    );
  };

  const patchPersonalJobLinks = useCallback(
    (jobId: string, patch: Partial<PersonalJob>) => {
      const actorUid = effectivePersonalJobsOwnerUid;
      const existing =
        personalJobs.find((j) => j.id === jobId) ||
        assignedByMeJobs.find((j) => j.id === jobId);
      if (!existing) return;
      const updated: PersonalJob = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setPersonalJobs((prev) => {
        if (!prev.some((j) => j.id === jobId)) return prev;
        const sorted = sortPersonalJobs(prev.map((j) => (j.id === jobId ? updated : j)));
        if (!isDemoMode && actorUid) {
          savePersonalJobsForUser(actorUid, sorted, activeCompanyId, activePersonalJobsMemberId);
        }
        return sorted;
      });
      setAssignedByMeJobs((prev) => {
        if (!prev.some((j) => j.id === jobId)) return prev;
        const sorted = sortPersonalJobs(prev.map((j) => (j.id === jobId ? updated : j)));
        if (!isDemoMode && actorUid) {
          saveAssignedPersonalJobsByManager(actorUid, sorted, activeCompanyId);
        }
        return sorted;
      });
      setPersonalJobToEdit((prev) => (prev?.id === jobId ? updated : prev));
      if (!isDemoMode && !isImpersonating && user && cloudSyncStatus !== 'quota_exceeded') {
        savePersonalJobToCloud(updated, updated.ownerUid, activeCompanyId).catch((err) => {
          console.error('Cloud patch personal job links error:', err);
        });
      }
    },
    [
      activeCompanyId,
      activePersonalJobsMemberId,
      assignedByMeJobs,
      cloudSyncStatus,
      effectivePersonalJobsOwnerUid,
      isDemoMode,
      isImpersonating,
      personalJobs,
      user,
    ]
  );

  const handleMovePersonalJobStage = (jobId: string, nextStage: PersonalJobStage) => {
    const actorUid = effectivePersonalJobsOwnerUid;
    if (!actorUid) return;
    const ownTarget = personalJobs.find(
      (j) => j.id === jobId && isPersonalJobOwnedBy(j, actorUid, activePersonalJobsMemberId)
    );
    const assignedTarget = assignedByMeJobs.find(
      (j) => j.id === jobId && j.assignedByUid === actorUid
    );
    const target = ownTarget || assignedTarget;
    if (!target || target.stage === nextStage) return;

    const nowIso = new Date().toISOString();
    const updatedJob: PersonalJob = {
      ...target,
      stage: nextStage,
      updatedAt: nowIso,
      completedAt: nextStage === 'completed' ? nowIso : undefined,
    };

    if (ownTarget) {
      setPersonalJobs((prev) => {
        const sorted = sortPersonalJobs(prev.map((j) => (j.id === jobId ? updatedJob : j)));
        if (!isDemoMode) {
          savePersonalJobsForUser(actorUid, sorted, activeCompanyId, activePersonalJobsMemberId);
        }
        return sorted;
      });
    }

    if (assignedTarget) {
      setAssignedByMeJobs((prev) => {
        const sorted = sortPersonalJobs(prev.map((j) => (j.id === jobId ? updatedJob : j)));
        if (!isDemoMode) {
          saveAssignedPersonalJobsByManager(actorUid, sorted, activeCompanyId);
        }
        return sorted;
      });
      if (isImpersonating && updatedJob.ownerUid !== actorUid) {
        upsertPersonalJobForUserStorage(
          updatedJob.ownerUid,
          updatedJob,
          activeCompanyId,
          updatedJob.ownerMemberId
        );
      }
    }

    if (!isDemoMode && !isImpersonating && user && cloudSyncStatus !== 'quota_exceeded') {
      savePersonalJobToCloud(updatedJob, updatedJob.ownerUid, activeCompanyId).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud move personal job stage error:', err);
      });
    }
    recordSessionChange(
      'update',
      `Job Stage Changed: ${updatedJob.title}`.slice(0, 290),
      `Moved from "${target.stage}" to "${nextStage}" (${updatedJob.ownerName}).`,
      {
        assetCode: updatedJob.linkedAssetCode,
        userName: currentIdentity,
        companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
        skipPersistence: isDemoMode,
      }
    );
  };

  const handleDeletePersonalJob = (jobId: string) => {
    const actorUid = effectivePersonalJobsOwnerUid;
    if (!actorUid) return;
    const ownTarget = personalJobs.find((j) => j.id === jobId);
    const assignedTarget = assignedByMeJobs.find((j) => j.id === jobId);
    const deletedJob = ownTarget || assignedTarget;

    setPersonalJobs((prev) => {
      if (!prev.some((j) => j.id === jobId)) return prev;
      const updated = prev.filter((j) => j.id !== jobId);
      if (!isDemoMode) {
        savePersonalJobsForUser(actorUid, updated, activeCompanyId, activePersonalJobsMemberId);
      }
      return updated;
    });

    if (assignedTarget) {
      setAssignedByMeJobs((prev) => {
        const updated = prev.filter((j) => j.id !== jobId);
        if (!isDemoMode) {
          saveAssignedPersonalJobsByManager(actorUid, updated, activeCompanyId);
        }
        return updated;
      });
      if (isImpersonating && assignedTarget.ownerUid !== actorUid) {
        removePersonalJobFromUserStorage(
          assignedTarget.ownerUid,
          jobId,
          activeCompanyId,
          assignedTarget.ownerMemberId
        );
      }
    }

    if (!isDemoMode && !isImpersonating && user && cloudSyncStatus !== 'quota_exceeded') {
      deletePersonalJobFromCloud(jobId, activeCompanyId).catch((err) => {
        if (isFirestoreQuotaError(err)) {
          setCloudSyncStatus('quota_exceeded');
          return;
        }
        console.error('Cloud delete personal job error:', err);
      });
    }
    if (deletedJob) {
      recordSessionChange(
        'delete',
        `Job Deleted: ${deletedJob.title}`.slice(0, 290),
        `Removed job (${deletedJob.stage} · ${deletedJob.priority}) owned by ${deletedJob.ownerName}.`,
        {
          assetCode: deletedJob.linkedAssetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    }
  };

  const handleAddExamplePersonalJobs = async () => {
    if (!requireAuthOrDemo('add example personal jobs')) return;
    const ownerUid = effectivePersonalJobsOwnerUid;
    if (!ownerUid) return;
    if (!isDemoMode) {
      markPersonalJobExamplesSeeded(ownerUid, activeCompanyId);
    }

    const { generateRandomExamplePersonalJobs } = await import('./data/examplePersonalJobs');
    const examples = generateRandomExamplePersonalJobs({
      ownerUid,
      ownerName: currentUserDisplayName,
      assets,
      perStageCount: 1,
      excludeTitles: personalJobs.map((j) => j.title),
    });

    setPersonalJobs((prev) => {
      const sorted = sortPersonalJobs([...examples, ...prev]);
      if (!isDemoMode) {
        savePersonalJobsForUser(ownerUid, sorted, activeCompanyId, activePersonalJobsMemberId);
      }
      return sorted;
    });

    if (!isDemoMode && !isImpersonating && user && cloudSyncStatus !== 'quota_exceeded') {
      seedPersonalJobsToCloud(examples, ownerUid, activeCompanyId).catch((err) => {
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

  // Enter Interactive Live Demo (JAM College Full Interactive Sandbox & 8-Step Guided Walkthrough)
  const handleEnterDemoMode = useCallback(
    (initialView?: LandingDemoTargetView) => {
      const bundle = buildGoodenoughDemoBundle(jamDemoShowcase);
      demoEnteredWithCloudRef.current = Boolean(jamDemoShowcase);
      const targetView: LandingDemoTargetView = initialView || 'home';
      const isDirectVisualMap = targetView === 'visual-map';
      const resolvedActiveView = isDirectVisualMap ? 'job-costing' : targetView;
      const matchingStepIndex = DEMO_TOUR_STEPS.findIndex(
        (s) => s.targetView === resolvedActiveView
      );
      setImpersonatedMember(null);
      setIsDemoMode(true);
      setTeamMembers(sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS));
      setAssets(bundle.assets);
      setContractors(bundle.contractors);
      setCallouts(bundle.callouts);
      setReactiveJobs(bundle.reactiveJobs);
      setPersonalJobs(bundle.personalJobs);
      setAssignedByMeJobs([]);
      setSessionChanges(bundle.changeLogs);
      setComplianceDocuments(bundle.documents);
      setPpmRegimes(bundle.ppmRegimes);
      setPurchaseOrders(bundle.purchaseOrders);
      setQuotes(bundle.quotes);
      setCommercialVisibilitySettings(bundle.commercialVisibilitySettings);
      setCostCodes(bundle.costCodes);
      setContractorLinks(bundle.contractorLinks);
      setContractorSubmissions(bundle.contractorSubmissions);
      setExplicitAssetGroups(bundle.explicitGroups || []);
      setAssetAliasRules(bundle.aliasRules || []);
      registerPublicContractorLinksInLocalCache(bundle.contractorLinks);
      registerPublicSubmissionsInLocalCache(bundle.contractorSubmissions);
      setShareContractorTarget(null);
      setIsContractorReviewQueueOpen(false);
      setPreviewContractorLink(null);
      setSelectedIds([]);
      setFilters(INITIAL_FILTERS);
      if (targetView === 'asset-360') {
        const demoGroups = resolveAssetGroups(
          bundle.assets,
          DEMO_COMPANY_RECORD.id,
          bundle.explicitGroups,
          bundle.aliasRules
        );
        if (demoGroups.length > 0) {
          setAsset360Target({ mode: 'group', groupId: demoGroups[0].id, groupKind: 'explicit' });
        } else {
          const firstPhysical = bundle.assets.find((a) => !a.isVirtualParent);
          setAsset360Target({ mode: 'single', assetId: firstPhysical?.id });
        }
      }
      if (isDirectVisualMap) {
        const featuredPo =
          bundle.purchaseOrders.find((p) => (p.assetCostAllocations?.length || 0) >= 2) ||
          bundle.purchaseOrders.find((p) => p.poNumber === 'PO-2026-0002') ||
          bundle.purchaseOrders[0];
        if (featuredPo) {
          setConnectionMapTarget({
            type: 'po',
            id: featuredPo.id,
            label: featuredPo.poNumber,
          });
        } else {
          setConnectionMapTarget(null);
        }
      } else {
        setConnectionMapTarget(null);
      }
      setActiveView(resolvedActiveView);
      setDemoTourStepIndex(matchingStepIndex >= 0 ? matchingStepIndex : 0);
      setIsDemoTourOpen(!isDirectVisualMap);
      setDemoReadOnlyAction(null);
      setIsRequestAccessOpen(false);
      setEditingAsset(null);
      setIsNewAssetOpen(false);
      setViewingPassportAsset(null);
      setViewingContractorPassport(null);
      setViewingCalloutDetail(null);
      setIsEmergencyDirectoryOpen(false);
      setQrStickerAssets(null);
      setPpmCompletionNotice(null);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [jamDemoShowcase]
  );

  // Reset JAM College live sandbox data cleanly in-memory without exiting demo mode
  const handleResetDemoSandbox = useCallback(() => {
    const bundle = buildGoodenoughDemoBundle(jamDemoShowcase);
    setTeamMembers(sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS));
    setAssets(bundle.assets);
    setContractors(bundle.contractors);
    setCallouts(bundle.callouts);
    setReactiveJobs(bundle.reactiveJobs);
    setPersonalJobs(bundle.personalJobs);
    setAssignedByMeJobs([]);
    setSessionChanges(bundle.changeLogs);
    setComplianceDocuments(bundle.documents);
    setPpmRegimes(bundle.ppmRegimes);
    setPurchaseOrders(bundle.purchaseOrders);
    setQuotes(bundle.quotes);
    setCommercialVisibilitySettings(bundle.commercialVisibilitySettings);
    setCostCodes(bundle.costCodes);
    setContractorLinks(bundle.contractorLinks);
    setContractorSubmissions(bundle.contractorSubmissions);
    setExplicitAssetGroups(bundle.explicitGroups || []);
    setAssetAliasRules(bundle.aliasRules || []);
    registerPublicContractorLinksInLocalCache(bundle.contractorLinks);
    registerPublicSubmissionsInLocalCache(bundle.contractorSubmissions);
    setShareContractorTarget(null);
    setIsContractorReviewQueueOpen(false);
    setPreviewContractorLink(null);
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    setPpmCompletionNotice({
      count: 0,
      headline: 'JAM College Sandbox Reset',
      detail: 'All assets, PPM schedules, callouts, jobs, certificates, purchase orders, and audit logs have been restored to the fresh JAM College dataset.',
    });
  }, [jamDemoShowcase]);

  // Compliance Certificate & Document Vault upload & delete handlers
  const handleUploadComplianceDocument = useCallback(
    async (payload: DocumentUploadPayload): Promise<ComplianceDocument> => {
      const uploaded = await uploadComplianceDocument({
        ...payload,
        companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
        uploadedBy: currentIdentity || currentUserDisplayName || 'Estates Team',
        isDemoMode,
      });
      setComplianceDocuments((prev) => [uploaded, ...prev.filter((d) => d.id !== uploaded.id)]);
      const logged = recordSessionChange(
        'create',
        `Document Uploaded: ${uploaded.title}`.slice(0, 290),
        `Uploaded ${uploaded.fileName} (${uploaded.category})${uploaded.assetCode ? ` · Asset: ${uploaded.assetCode}` : ''}${uploaded.contractorName ? ` · Contractor: ${uploaded.contractorName}` : ''}${uploaded.expiryDate ? ` · Expires: ${uploaded.expiryDate}` : ''}`.slice(0, 3800),
        { assetCode: uploaded.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return uploaded;
    },
    [activeCompanyId, currentIdentity, currentUserDisplayName, isDemoMode]
  );

  const handleDeleteComplianceDocument = useCallback(
    async (docItem: ComplianceDocument): Promise<void> => {
      if (!isDemoMode && !rbacPermissions.canManageComplianceVault) return;
      const guard = canHardDeleteRecord('compliance_document', docItem);
      if (!guard.allowed && guard.requireVoidArchive) {
        setVoidArchiveReasonInput('');
        setVoidArchiveError(null);
        setVoidArchivePrompt({
          kind: 'compliance_document',
          recordTitle: `${docItem.title} (${docItem.fileName})`,
          guardReason:
            guard.reason ||
            'Verified or statutory compliance records cannot be hard-deleted. Archive with a mandatory audit reason instead.',
          docItem,
        });
        return;
      }
      await deleteComplianceDocument(docItem, {
        isDemoMode,
        companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
      });
      setComplianceDocuments((prev) => prev.filter((d) => d.id !== docItem.id));
      const logged = recordSessionChange(
        'delete',
        `Document Removed: ${docItem.title}`.slice(0, 290),
        `Deleted ${docItem.fileName} (${docItem.category}) from Document Vault.`,
        { assetCode: docItem.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, rbacPermissions.canManageComplianceVault, currentIdentity, isDemoMode]
  );

  const handleVerifyComplianceDocument = useCallback(
    async (docItem: ComplianceDocument): Promise<void> => {
      if (!isDemoMode && !canManageJobs && !isAdmin) return;
      const actor = currentIdentity || currentUserDisplayName || 'Estates Team';
      const updated = await updateComplianceDocumentMetadata(
        docItem,
        {
          verifiedAt: new Date().toISOString(),
          verifiedBy: actor,
        },
        {
          isDemoMode,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
        }
      );
      setComplianceDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      const logged = recordSessionChange(
        'update',
        `Document Verified: ${updated.title}`.slice(0, 290),
        `Verified compliance document ${updated.fileName}${updated.assetCode ? ` (${updated.assetCode})` : ''} by ${actor}.`,
        { assetCode: updated.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, canManageJobs, currentIdentity, currentUserDisplayName, isAdmin, isDemoMode]
  );

  const handleUpdateComplianceDocument = useCallback(
    async (
      docItem: ComplianceDocument,
      patch: Partial<
        Pick<
          ComplianceDocument,
          'title' | 'category' | 'certificateNumber' | 'issuedDate' | 'expiryDate' | 'outcome' | 'notes'
        >
      >
    ): Promise<void> => {
      if (!isDemoMode && !canManageJobs && !isAdmin) return;
      const updated = await updateComplianceDocumentMetadata(docItem, patch, {
        isDemoMode,
        companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
      });
      setComplianceDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      const logged = recordSessionChange(
        'update',
        `Document Updated: ${updated.title}`.slice(0, 290),
        `Updated metadata (${updated.category}${updated.expiryDate ? ` · Expires ${updated.expiryDate}` : ''}${updated.outcome ? ` · ${updated.outcome}` : ''}).`,
        { assetCode: updated.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, canManageJobs, currentIdentity, isAdmin, isDemoMode]
  );

  const handleOpenAsset360 = useCallback(
    (asset: AssetItem) => {
      const tenantScopeId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const groups = resolveAssetGroups(assets, tenantScopeId);
      const matchedGroup = resolveGroupForAsset(asset, groups);
      if (asset.isVirtualParent && matchedGroup) {
        setAsset360Target({ mode: 'group', groupId: matchedGroup.id });
      } else {
        setAsset360Target({
          mode: 'single',
          assetId: asset.id,
          groupId: matchedGroup?.id,
        });
      }
      setViewingPassportAsset(null);
      setActiveView('asset-360');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [assets, activeCompanyId, isDemoMode]
  );

  const handleOpenGroupedAssets360 = useCallback(() => {
    const tenantScopeId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    const groups = resolveAssetGroups(assets, tenantScopeId);
    if (groups.length > 0) {
      setAsset360Target({ mode: 'group', groupId: groups[0].id });
    } else {
      const firstPhysical = assets.find((a) => !a.isVirtualParent);
      setAsset360Target({ mode: 'single', assetId: firstPhysical?.id });
    }
    setActiveView('asset-360');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [assets, activeCompanyId, isDemoMode]);

  const handleSaveAssetGroup = useCallback(
    async (payload: AssetGroupSavePayload): Promise<void> => {
      if (!isDemoMode && !canManageJobs && !isAdmin) return;
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const nowIso = new Date().toISOString();
      const memberSet = new Set(payload.memberAssetIds);

      const groupId =
        payload.mode === 'edit' &&
        payload.groupId &&
        !payload.groupId.startsWith('group:') &&
        !payload.groupId.startsWith('smart-')
          ? payload.groupId
          : `GRP-${Date.now().toString(36).toUpperCase()}`;

      const existingExplicit = explicitAssetGroups.find((g) => g.id === groupId);
      const explicitRecord: ExplicitAssetGroup = {
        id: groupId,
        orgId: effectiveOrgId,
        name: payload.name,
        code: payload.code,
        building: payload.building,
        location: payload.location,
        assetSystem: payload.assetSystem,
        assetIds: Array.from(memberSet),
        ...(payload.autoMatchRules ? { autoMatchRules: payload.autoMatchRules } : {}),
        ...(payload.installDate ? { installDate: payload.installDate } : {}),
        ...(typeof payload.expectedLifeYears === 'number'
          ? { expectedLifeYears: payload.expectedLifeYears }
          : {}),
        ...(payload.warrantyExpiry ? { warrantyExpiry: payload.warrantyExpiry } : {}),
        ...(payload.midLifeOverhaulDate ? { midLifeOverhaulDate: payload.midLifeOverhaulDate } : {}),
        createdAt: existingExplicit?.createdAt || nowIso,
        updatedAt: nowIso,
        createdBy: existingExplicit?.createdBy || currentIdentity,
      };

      const nextExplicitGroups = await persistExplicitAssetGroup(
        explicitRecord,
        explicitAssetGroups,
        { isDemoMode, companyId: effectiveOrgId }
      );
      setExplicitAssetGroups(nextExplicitGroups);

      const existingParent = assets.find((a) => a.id === groupId);
      const groupRecord: AssetItem = {
        id: groupId,
        assetCode: payload.code,
        assetDescription: payload.name,
        building: payload.building,
        location: payload.location,
        assetSystem: payload.assetSystem,
        assetStatus: existingParent?.assetStatus || 'Active',
        assetGroup: 'Parent Asset',
        isVirtualParent: true,
        assetQuantity: Math.max(1, payload.memberAssetIds.length),
        sfg20Tier: existingParent?.sfg20Tier || 'Mandatory',
        bsriaRisk: existingParent?.bsriaRisk || 'High',
        ppmFrequency: existingParent?.ppmFrequency || 'Quarterly',
        installDate: payload.installDate,
        expectedLifeYears: payload.expectedLifeYears,
        warrantyExpiry: payload.warrantyExpiry,
        midLifeOverhaulDate: payload.midLifeOverhaulDate,
        assignedTo: existingParent?.assignedTo || 'In-House Estates',
        permitRequired: existingParent?.permitRequired || 'None',
        orgId: effectiveOrgId,
        updatedAt: nowIso,
      };

      const changedCloudAssets: AssetItem[] = [groupRecord];

      setAssets((prev) => {
        const hasExisting = prev.some((a) => a.id === groupId);
        const mapped = prev.map((a) => {
          if (a.id === groupId) {
            return groupRecord;
          }
          if (a.isVirtualParent) return a;
          const shouldBelong = memberSet.has(a.id);
          const currentlyBelongs = a.parentGroupId === groupId;
          if (shouldBelong && (!currentlyBelongs || a.parentGroupName !== payload.name)) {
            const updatedMember: AssetItem = {
              ...a,
              parentGroupId: groupId,
              parentGroupName: payload.name,
              updatedAt: nowIso,
            };
            changedCloudAssets.push(updatedMember);
            return updatedMember;
          }
          if (!shouldBelong && currentlyBelongs) {
            const detached: AssetItem = {
              ...a,
              updatedAt: nowIso,
            };
            delete detached.parentGroupId;
            delete detached.parentGroupName;
            changedCloudAssets.push(detached);
            return detached;
          }
          return a;
        });

        const nextList = hasExisting ? mapped : [groupRecord, ...mapped];
        if (!isDemoMode) {
          saveAssetsToStorage(nextList);
        }
        return nextList;
      });

      if (!isDemoMode && user) {
        await Promise.allSettled(
          changedCloudAssets.map((item) => saveAssetToCloud(item, currentIdentity))
        );
      }

      setAsset360Target({ mode: 'group', groupId, groupKind: 'explicit' });
      const logged = recordSessionChange(
        payload.mode === 'create' ? 'create' : 'update',
        `${payload.mode === 'create' ? 'Created' : 'Updated'} Plant Group: ${payload.name}`.slice(0, 290),
        `Group ${payload.code} (${payload.building}) configured with ${payload.memberAssetIds.length} explicit member${payload.memberAssetIds.length === 1 ? '' : 's'}${payload.autoMatchRules ? ' + auto-match rules' : ''}.`,
        { assetCode: payload.code, count: payload.memberAssetIds.length, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, assets, canManageJobs, currentIdentity, explicitAssetGroups, isAdmin, isDemoMode, user]
  );

  const handleSaveAssetAliasRule = useCallback(
    async (rule: AssetNameAliasRule) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const updated = await persistAssetGroupAliasRule(rule, assetAliasRules, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setAssetAliasRules(updated);
      const logged = recordSessionChange(
        'update',
        `Merged Asset Name Alias: ${rule.canonicalName}`.slice(0, 290),
        `Mapped ${rule.aliases.length} spelling variant(s) (${rule.aliases.join(', ')}) into "${rule.canonicalName}"${rule.building ? ` (${rule.building})` : ''}.`,
        { count: rule.aliases.length, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, assetAliasRules, currentIdentity, isDemoMode]
  );

  const handleDeleteAssetAliasRule = useCallback(
    async (ruleId: string) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const updated = await removeAssetGroupAliasRule(ruleId, assetAliasRules, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setAssetAliasRules(updated);
    },
    [activeCompanyId, assetAliasRules, isDemoMode]
  );

  const handleOpenGroupCardIn360 = useCallback((grp: AssetGroupRollupCard) => {
    setAsset360Target({
      mode: 'group',
      groupId: grp.id,
      groupKind: grp.groupKind,
      assetId: grp.memberAssets[0]?.id,
    });
    setActiveView('asset-360');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleInspectAssetGroup = useCallback(
    (memberAssets: AssetItem[], groupLabel: string) => {
      if (!memberAssets || memberAssets.length === 0) return;
      setPpmCompletionTarget({
        mode: memberAssets.length === 1 ? 'single' : 'bulk',
        assets: memberAssets,
        initialSelectedAssetIds: memberAssets.map((a) => a.id),
        title: `Grouped Inspection · ${groupLabel}`,
        subtitle: `${memberAssets.length} serial-level unit${memberAssets.length === 1 ? '' : 's'} — record per-asset Pass / Fail / N/A sign-offs`,
        groupLabel,
      });
    },
    []
  );

  const handlePromoteVirtualGroupToExplicit = useCallback(
    async (grp: AssetGroupRollupCard) => {
      await handleSaveAssetGroup({
        mode: 'create',
        name: grp.building && grp.groupKind === 'same_name_site' ? `${grp.name} — ${grp.building}` : grp.name,
        code: grp.code.replace(/^(SET|CAT)-/, 'GRP-'),
        building: grp.building,
        location: grp.location,
        assetSystem: grp.assetSystem,
        memberAssetIds: grp.memberAssets.map((m) => m.id),
        autoMatchRules:
          grp.groupKind === 'same_name_site'
            ? {
                building: grp.building,
                normalizedName: grp.normalizedKey,
              }
            : {
                category: grp.assetSystem,
              },
      });
    },
    [handleSaveAssetGroup]
  );

  const handleAsset360AuditBundleExported = useCallback(
    (scopeLabel: string, fileName: string, assetCode?: string) => {
      const logged = recordSessionChange(
        'export',
        `Asset 360 Audit Bundle Exported (${scopeLabel})`.slice(0, 290),
        `Generated pre-scoped PDF audit bundle: ${fileName}`,
        { assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [currentIdentity, isDemoMode]
  );

  // Phase 3: Job Costing, Purchase Orders & Cost Code Budget handlers
  const handleOpenCreatePo = useCallback((prefill?: PurchaseOrderPrefillContext) => {
    setEditingPurchaseOrder(null);
    setPurchaseOrderPrefill(prefill || null);
    setIsPurchaseOrderModalOpen(true);
  }, []);

  const handleOpenEditPo = useCallback((po: PurchaseOrderRecord) => {
    setEditingPurchaseOrder(po);
    setPurchaseOrderPrefill(null);
    setIsPurchaseOrderModalOpen(true);
  }, []);

  const handleSavePurchaseOrder = useCallback(
    async (po: PurchaseOrderRecord): Promise<PurchaseOrderRecord> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const saved = await upsertCompanyPurchaseOrder(po, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setPurchaseOrders((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
      if (saved.personalJobId) {
        patchPersonalJobLinks(saved.personalJobId, {
          linkedPoId: saved.id,
          linkedPoNumber: saved.poNumber,
          ...(saved.contractorId ? { linkedContractorId: saved.contractorId } : {}),
          ...(saved.contractorName ? { linkedContractorName: saved.contractorName } : {}),
        });
      }
      const logged = recordSessionChange(
        purchaseOrders.some((p) => p.id === saved.id) ? 'update' : 'create',
        `Purchase Order ${saved.poNumber}: ${saved.title}`.slice(0, 290),
        `Supplier: ${saved.contractorName} · Gross £${saved.grossAmount.toFixed(2)} · Status: ${saved.status}${saved.externalPoReference ? ` · Ext PO: ${saved.externalPoReference}` : ''}`,
        { assetCode: saved.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return saved;
    },
    [activeCompanyId, currentIdentity, isDemoMode, patchPersonalJobLinks, purchaseOrders]
  );

  const handleDeletePurchaseOrder = useCallback(
    async (po: PurchaseOrderRecord): Promise<void> => {
      if (!isDemoMode && !rbacPermissions.canApprovePOs && !isAdmin) return;
      const guard = canHardDeleteRecord('purchase_order', po);
      if (!guard.allowed && guard.requireVoidArchive) {
        setVoidArchiveReasonInput('');
        setVoidArchiveError(null);
        setVoidArchivePrompt({
          kind: 'purchase_order',
          recordTitle: `${po.poNumber} — ${po.title}`,
          guardReason:
            guard.reason ||
            'Approved, issued, invoiced, or paid Purchase Orders cannot be hard-deleted. Void with a mandatory audit reason instead.',
          po,
        });
        return;
      }
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      await removeCompanyPurchaseOrder(po.id, {
        isDemoMode,
        companyId: effectiveOrgId,
        existingStatus: po.status,
      });
      setPurchaseOrders((prev) => prev.filter((item) => item.id !== po.id));
      const logged = recordSessionChange(
        'delete',
        `Purchase Order Deleted: ${po.poNumber}`.slice(0, 290),
        `Removed ${po.poNumber} (${po.title}) for ${po.contractorName}.`,
        { assetCode: po.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, rbacPermissions.canApprovePOs, currentIdentity, isAdmin, isDemoMode]
  );

  const handleConfirmVoidArchive = useCallback(async () => {
    if (!voidArchivePrompt) return;
    const validation = validateVoidArchiveReason(voidArchiveReasonInput);
    if (!validation.valid) {
      setVoidArchiveError(validation.error || 'Please enter a brief audit reason.');
      return;
    }
    const cleanReason = voidArchiveReasonInput.trim();

    setIsVoidArchiving(true);
    setVoidArchiveError(null);
    try {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const actorName = currentIdentity || currentUserDisplayName || 'Estates Admin';

      if (voidArchivePrompt.kind === 'purchase_order' && voidArchivePrompt.po) {
        const voided = await voidOrArchivePurchaseOrder(
          voidArchivePrompt.po,
          cleanReason,
          actorName,
          { isDemoMode, companyId: effectiveOrgId }
        );
        setPurchaseOrders((prev) => prev.map((item) => (item.id === voided.id ? voided : item)));
        const logged = recordSessionChange(
          'update',
          `Purchase Order Voided (Audit Guardrail): ${voided.poNumber}`.slice(0, 290),
          `Voided ${voided.poNumber} (${voided.title}) instead of hard-delete. Reason: ${cleanReason}`,
          { assetCode: voided.assetCode, count: 1, userName: actorName, skipPersistence: isDemoMode }
        );
        setSessionChanges((prev) => [logged, ...prev]);
      } else if (voidArchivePrompt.kind === 'compliance_document' && voidArchivePrompt.docItem) {
        const archived = await archiveComplianceDocument(
          voidArchivePrompt.docItem,
          cleanReason,
          actorName,
          { isDemoMode, companyId: effectiveOrgId }
        );
        setComplianceDocuments((prev) => prev.map((d) => (d.id === archived.id ? archived : d)));
        const logged = recordSessionChange(
          'update',
          `Compliance Record Archived (Audit Guardrail): ${archived.title}`.slice(0, 290),
          `Archived ${archived.fileName} (${archived.category}) instead of hard-delete. Reason: ${cleanReason}`,
          { assetCode: archived.assetCode, count: 1, userName: actorName, skipPersistence: isDemoMode }
        );
        setSessionChanges((prev) => [logged, ...prev]);
      }

      setVoidArchivePrompt(null);
      setVoidArchiveReasonInput('');
    } catch (err) {
      setVoidArchiveError(
        err instanceof Error ? err.message : 'Could not complete void/archive action.'
      );
    } finally {
      setIsVoidArchiving(false);
    }
  }, [
    voidArchivePrompt,
    voidArchiveReasonInput,
    isDemoMode,
    activeCompanyId,
    currentIdentity,
    currentUserDisplayName,
  ]);

  const handleApprovePurchaseOrder = useCallback(
    async (po: PurchaseOrderRecord): Promise<void> => {
      const nowIso = new Date().toISOString();
      const updated: PurchaseOrderRecord = {
        ...po,
        status: 'approved',
        approvedBy: currentIdentity || currentUserDisplayName || 'Estates Manager',
        approvedAt: nowIso,
        rejectedReason: undefined,
        updatedAt: nowIso,
      };
      await handleSavePurchaseOrder(updated);
    },
    [currentIdentity, currentUserDisplayName, handleSavePurchaseOrder]
  );

  const handleRejectPurchaseOrder = useCallback(
    async (po: PurchaseOrderRecord, reason: string): Promise<void> => {
      const nowIso = new Date().toISOString();
      const updated: PurchaseOrderRecord = {
        ...po,
        status: 'rejected',
        rejectedReason: reason,
        updatedAt: nowIso,
      };
      await handleSavePurchaseOrder(updated);
    },
    [handleSavePurchaseOrder]
  );

  const handleTransitionPurchaseOrder = useCallback(
    async (
      po: PurchaseOrderRecord,
      nextStatus: PurchaseOrderRecord['status'],
      extra?: {
        invoiceNumber?: string;
        invoiceDate?: string;
        invoicedNetAmount?: number;
        invoicedGrossAmount?: number;
        paidDate?: string;
        note?: string;
      }
    ): Promise<void> => {
      const { buildTransitionedPo } = await import('./utils/poWorkflow');
      const actor = currentIdentity || currentUserDisplayName || 'Estates Manager';
      const nextPo = buildTransitionedPo(po, nextStatus, actor, extra);
      await handleSavePurchaseOrder(nextPo);
    },
    [currentIdentity, currentUserDisplayName, handleSavePurchaseOrder]
  );

  const handleDownloadPurchaseOrderPdf = useCallback(
    async (po: PurchaseOrderRecord) => {
      const matchedContractor =
        contractors.find((c) => c.id === po.contractorId) ||
        contractors.find(
          (c) => c.companyName.trim().toLowerCase() === (po.contractorName || '').trim().toLowerCase()
        ) ||
        null;
      const { generatePurchaseOrderPdf } = await import('./utils/purchaseOrderPdf');
      generatePurchaseOrderPdf(po, {
        companyName: activeCompanyDisplayName,
        contractor: matchedContractor,
        branding: resolvedCompanyBranding,
      });
      recordSessionChange(
        'export',
        `Purchase Order PDF Exported: ${po.poNumber}`,
        `${po.title} • ${po.contractorName || 'Supplier'} • Gross £${(po.grossAmount || 0).toFixed(2)}`,
        {
          assetCode: po.assetCode,
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [
      activeCompanyDisplayName,
      activeCompanyId,
      contractors,
      currentIdentity,
      isDemoMode,
      resolvedCompanyBranding,
    ]
  );

  const handleChangePoApprovalThreshold = useCallback(
    (amount: number) => {
      setPoApprovalThresholdGbp(amount);
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      if (!isDemoMode) {
        saveApprovalThresholdGbp(amount, effectiveOrgId);
      }
      // Sync tenant-wide approval limit to commercial_settings so every manager/admin sees the exact same threshold
      const updatedSettings: CommercialVisibilitySettings = {
        ...commercialVisibilitySettings,
        orgId: effectiveOrgId,
        approvalThresholdGbp: amount,
        updatedAt: new Date().toISOString(),
        updatedBy: currentIdentity || currentUserDisplayName || 'Estates Admin',
      };
      setCommercialVisibilitySettings(updatedSettings);
      void upsertCompanyCommercialVisibilitySettings(updatedSettings, {
        isDemoMode,
        companyId: effectiveOrgId,
      }).catch((err) => console.warn('Commercial threshold sync warning:', err));
      recordSessionChange(
        'update',
        `PO Approval Threshold Updated to £${amount.toLocaleString('en-GB')}`,
        `Purchase Orders above £${amount.toLocaleString('en-GB')} now require manager approval.`,
        {
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [activeCompanyId, currentIdentity, isDemoMode]
  );

  const handleSaveCostCode = useCallback(
    async (cc: CostCodeBudget) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const existed = costCodes.some((item) => item.id === cc.id);
      const saved = await upsertCompanyCostCode(cc, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setCostCodes((prev) =>
        [...prev.filter((item) => item.id !== saved.id), saved].sort((a, b) =>
          a.code.localeCompare(b.code)
        )
      );
      recordSessionChange(
        existed ? 'update' : 'create',
        `${existed ? 'Cost Code Budget Updated' : 'Cost Code Budget Created'}: ${saved.code}`,
        `${saved.name}${saved.building ? ` (${saved.building})` : ''} • Annual budget £${(saved.annualBudget || 0).toLocaleString('en-GB')}`,
        {
          userName: currentIdentity,
          companyId: effectiveOrgId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [activeCompanyId, costCodes, currentIdentity, isDemoMode]
  );

  const handleDeleteCostCode = useCallback(
    async (costCodeId: string) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const removed = costCodes.find((item) => item.id === costCodeId);
      await removeCompanyCostCode(costCodeId, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setCostCodes((prev) => prev.filter((item) => item.id !== costCodeId));
      recordSessionChange(
        'delete',
        `Cost Code Budget Deleted: ${removed?.code || costCodeId}`,
        removed
          ? `Removed cost code "${removed.name}"${removed.building ? ` (${removed.building})` : ''} (£${(removed.annualBudget || 0).toLocaleString('en-GB')}).`
          : `Removed cost code budget ${costCodeId}.`,
        {
          userName: currentIdentity,
          companyId: effectiveOrgId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [activeCompanyId, costCodes, currentIdentity, isDemoMode]
  );

  // Phase 4: Magic-Link Contractor Portal handlers
  const pendingContractorSubmissionsCount = useMemo(
    () => contractorSubmissions.filter((s) => s.reviewStatus === 'pending_review').length,
    [contractorSubmissions]
  );

  const handleOpenShareLinkForPo = useCallback(
    (po: PurchaseOrderRecord) => {
      const matchedContractor =
        contractors.find((c) => c.id === po.contractorId) ||
        contractors.find(
          (c) => c.companyName.trim().toLowerCase() === (po.contractorName || '').trim().toLowerCase()
        ) ||
        null;
      const matchedAsset =
        (po.assetId ? assets.find((a) => a.id === po.assetId) : undefined) ||
        (po.assetCode ? assets.find((a) => a.assetCode === po.assetCode) : undefined) ||
        null;
      setShareContractorTarget({
        scopeType: 'purchase_order',
        title: `${po.poNumber} · ${po.title}`,
        contractorId: po.contractorId || matchedContractor?.id,
        contractorName: po.contractorName,
        contractorEmail: matchedContractor?.email,
        purchaseOrderId: po.id,
        poNumber: po.poNumber,
        poGrossAmount: po.grossAmount,
        calloutId: po.calloutId,
        assetId: po.assetId,
        assetCode: po.assetCode,
        assetDescription: matchedAsset?.assetDescription,
        building: po.building,
        defaultInstructions:
          po.description ||
          `Please confirm attendance ETA, upload your completion certificate / service sheet, and submit your final VAT invoice referencing ${po.poNumber}.`,
      });
    },
    [assets, contractors]
  );

  const handleOpenShareLinkForPpm = useCallback(
    (asset: AssetItem, regime: AssetPpmRegime) => {
      const matchedContractor =
        contractors.find((c) => c.id === regime.contractorId) ||
        contractors.find(
          (c) =>
            c.companyName.trim().toLowerCase() ===
            (regime.assignedTo || asset.assignedTo || '').trim().toLowerCase()
        ) ||
        null;
      const complianceWarnings = evaluateContractorComplianceWarnings(
        matchedContractor || undefined,
        complianceDocuments
      );
      const template = regime.checklistTemplateId
        ? customChecklistTemplates.find((t) => t.id === regime.checklistTemplateId)
        : undefined;
      const checklistSteps = template?.steps?.map((s) => s.label).slice(0, 20);
      setShareContractorTarget({
        scopeType: 'ppm',
        title: `PPM Schedule: ${regime.regimeName} (${regime.frequency}) — ${asset.assetCode}`,
        contractorId: regime.contractorId || matchedContractor?.id,
        contractorName:
          matchedContractor?.companyName || regime.assignedTo || asset.assignedTo || 'Appointed Contractor',
        contractorEmail: matchedContractor?.email,
        ppmRegimeId: regime.id,
        ppmRegimeName: regime.regimeName,
        ppmChecklistSteps: checklistSteps,
        assetId: asset.id,
        assetCode: asset.assetCode,
        assetDescription: asset.assetDescription,
        building: asset.building,
        location: asset.location,
        complianceWarnings,
        defaultInstructions: `Please complete the ${regime.frequency} SFG20 PPM inspection for ${asset.assetCode} (${asset.assetDescription}), record your checklist pass/fail results, and upload the signed compliance certificate / service sheet.`,
      });
    },
    [complianceDocuments, contractors, customChecklistTemplates]
  );

  const handleOpenShareLinkForCallout = useCallback(
    (callout: CalloutRecord) => {
      const matchedContractor =
        contractors.find((c) => c.id === callout.contractorId) ||
        contractors.find(
          (c) =>
            c.companyName.trim().toLowerCase() === (callout.contractorName || '').trim().toLowerCase()
        ) ||
        null;
      setShareContractorTarget({
        scopeType: 'callout',
        title: `${callout.referenceNumber} · ${callout.defectDescription.slice(0, 72)}`,
        contractorId: callout.contractorId || matchedContractor?.id,
        contractorName: callout.contractorName,
        contractorEmail: matchedContractor?.email,
        calloutId: callout.id,
        calloutRef: callout.referenceNumber,
        assetId: callout.assetId,
        assetCode: callout.assetCode,
        assetDescription: callout.assetDescription,
        building: callout.building,
        location: callout.location,
        defaultInstructions: `Reactive callout ${callout.referenceNumber} (${callout.priority}): ${callout.defectDescription}. Please confirm attending engineer ETA and upload your remedial quote or service sheet.`,
      });
    },
    [contractors]
  );

  const handleOpenShareComplianceLink = useCallback((contractor: ContractorSupplier) => {
    setShareContractorTarget({
      scopeType: 'compliance_renewal',
      title: `Annual Compliance Renewal · ${contractor.companyName}`,
      contractorId: contractor.id,
      contractorName: contractor.companyName,
      contractorEmail: contractor.email,
      defaultInstructions: `Please upload your renewed Public & Employers Liability Insurance, current RAMS pack, and trade accreditation certificates (SafeContractor / CHAS / BAFE / Gas Safe / NICEIC) for ${contractor.companyName}.`,
    });
  }, []);

  const handleCreateContractorLink = useCallback(
    async (link: ContractorMagicLink): Promise<ContractorMagicLink> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const saved = await upsertCompanyContractorLink(link, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setContractorLinks((prev) => [saved, ...prev.filter((item) => item.token !== saved.token)]);
      const logged = recordSessionChange(
        'create',
        `Contractor Magic Link Issued: ${saved.contractorName}`.slice(0, 290),
        `Scoped to ${saved.title} · Expires ${saved.expiresAt.slice(0, 10)} · Allowed: ${saved.allowedSubmissions.join(', ')}.`,
        { assetCode: saved.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return saved;
    },
    [activeCompanyId, currentIdentity, isDemoMode]
  );

  const handleRevokeContractorLink = useCallback(
    async (link: ContractorMagicLink): Promise<void> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const nowIso = new Date().toISOString();
      const revoked: ContractorMagicLink = {
        ...link,
        status: 'revoked',
        revokedAt: nowIso,
        revokedBy: currentIdentity || currentUserDisplayName || 'Estates Team',
        updatedAt: nowIso,
      };
      const saved = await upsertCompanyContractorLink(revoked, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setContractorLinks((prev) => prev.map((item) => (item.token === saved.token ? saved : item)));
      const logged = recordSessionChange(
        'update',
        `Contractor Magic Link Revoked: ${saved.contractorName}`.slice(0, 290),
        `Revoked portal access for ${saved.title} (token ${saved.token.slice(0, 10)}…).`,
        { assetCode: saved.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, currentIdentity, currentUserDisplayName, isDemoMode]
  );

  const handleSaveQuote = useCallback(
    async (
      quote: ContractorQuote,
      supersededPrevious?: ContractorQuote | null
    ): Promise<ContractorQuote> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const savedQuote = await upsertCompanyQuote(quote, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      let savedPrevious: ContractorQuote | null = null;
      if (supersededPrevious) {
        savedPrevious = await upsertCompanyQuote(supersededPrevious, {
          isDemoMode,
          companyId: effectiveOrgId,
        });
      }
      setQuotes((prev) => {
        const next = prev.map((item) =>
          savedPrevious && item.id === savedPrevious.id ? savedPrevious : item
        );
        return [savedQuote, ...next.filter((item) => item.id !== savedQuote.id)];
      });
      const logged = recordSessionChange(
        supersededPrevious ? 'update' : 'create',
        `${supersededPrevious ? 'Quote Revision Published' : 'Contractor Quote Logged'}: ${savedQuote.quoteNumber} v${savedQuote.version}`.slice(0, 290),
        `${savedQuote.contractorName} — ${savedQuote.title} (£${savedQuote.grossAmount.toFixed(2)} inc. VAT${
          supersededPrevious ? `; supersedes v${supersededPrevious.version}` : ''
        }).`,
        {
          assetCode: savedQuote.assetCode,
          count: 1,
          userName: currentIdentity,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return savedQuote;
    },
    [activeCompanyId, currentIdentity, isDemoMode]
  );

  const handleDeleteQuote = useCallback(
    async (quote: ContractorQuote): Promise<void> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      await removeCompanyQuote(quote.id, { isDemoMode, companyId: effectiveOrgId });
      setQuotes((prev) => prev.filter((item) => item.id !== quote.id));
      const logged = recordSessionChange(
        'delete',
        `Quote Deleted: ${quote.quoteNumber} v${quote.version}`.slice(0, 290),
        `Removed quote from ${quote.contractorName} (${quote.title}).`,
        { assetCode: quote.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, currentIdentity, isDemoMode]
  );

  const handleConvertQuoteToPo = useCallback(
    async (quote: ContractorQuote): Promise<PurchaseOrderRecord> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const actor = currentIdentity || currentUserDisplayName || 'Estates Manager';
      const rawQuote = quotes.find((q) => q.id === quote.id) || quote;
      const effectiveThreshold =
        typeof commercialVisibilitySettings.approvalThresholdGbp === 'number'
          ? commercialVisibilitySettings.approvalThresholdGbp
          : poApprovalThresholdGbp;
      const { purchaseOrder, updatedQuote, supersededSiblings } =
        buildConvertedPurchaseOrderFromQuote({
          quote: rawQuote,
          siblingQuotes: quotes,
          poNumber: generateNextPoNumber(purchaseOrders),
          requestedBy: actor,
          approvalThresholdGbp: effectiveThreshold,
          autoApprove: isDemoMode || isAdmin || canManageJobs,
        });

      const savedPo = await handleSavePurchaseOrder(purchaseOrder);
      const savedQuote = await upsertCompanyQuote(updatedQuote, {
        isDemoMode,
        companyId: effectiveOrgId,
      });

      const savedCompetingMap = new Map<string, ContractorQuote>();
      for (const comp of supersededSiblings) {
        const savedComp = await upsertCompanyQuote(comp, {
          isDemoMode,
          companyId: effectiveOrgId,
        });
        savedCompetingMap.set(savedComp.id, savedComp);
      }

      setQuotes((prev) =>
        prev.map((item) => {
          if (item.id === savedQuote.id) return savedQuote;
          return savedCompetingMap.get(item.id) || item;
        })
      );

      // Lock awarded RFQ/quote links AND back-populate purchaseOrderId / poNumber / poGrossAmount
      // onto matching callout/RFQ links so the contractor can submit their final invoice directly against this PO.
      const matchingLinksToUpdate = contractorLinks.filter(
        (l) =>
          (rawQuote.magicLinkToken && l.token === rawQuote.magicLinkToken) ||
          (rawQuote.rfqGroupId && l.rfqGroupId === rawQuote.rfqGroupId) ||
          (rawQuote.calloutId &&
            l.calloutId === rawQuote.calloutId &&
            (!rawQuote.contractorId || !l.contractorId || l.contractorId === rawQuote.contractorId))
      );
      for (const ml of matchingLinksToUpdate) {
        const isWinningContractor =
          !rawQuote.contractorId ||
          !ml.contractorId ||
          ml.contractorId === rawQuote.contractorId ||
          ml.token === rawQuote.magicLinkToken;
        const nextLink: ContractorMagicLink = {
          ...ml,
          isQuoteLocked: true,
          quoteLockReason: `Awarded and converted to ${savedPo.poNumber} on ${new Date()
            .toISOString()
            .slice(0, 10)}. Quote editing is locked.`,
          ...(isWinningContractor
            ? {
                purchaseOrderId: savedPo.id,
                poNumber: savedPo.poNumber,
                poGrossAmount: savedPo.grossAmount,
              }
            : {}),
          updatedAt: new Date().toISOString(),
        };
        try {
          const savedLink = await upsertCompanyContractorLink(nextLink, {
            isDemoMode,
            companyId: effectiveOrgId,
          });
          setContractorLinks((prev) =>
            prev.map((x) => (x.token === savedLink.token ? savedLink : x))
          );
        } catch (linkErr) {
          console.warn('Non-blocking magic link PO sync warning:', linkErr);
        }
      }

      const logged = recordSessionChange(
        'create',
        `Converted Quote ${rawQuote.quoteNumber} v${rawQuote.version} → ${savedPo.poNumber}`.slice(0, 290),
        `Snapshotted accepted quote from ${rawQuote.contractorName} (£${rawQuote.grossAmount.toFixed(2)}) into ${savedPo.poNumber}${
          supersededSiblings.length > 0
            ? ` and closed ${supersededSiblings.length} competing RFQ bid(s)`
            : ''
        }.`,
        {
          assetCode: rawQuote.assetCode,
          count: 1,
          userName: currentIdentity,
          skipPersistence: isDemoMode,
        }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return savedPo;
    },
    [
      activeCompanyId,
      canManageJobs,
      commercialVisibilitySettings.approvalThresholdGbp,
      contractorLinks,
      currentIdentity,
      currentUserDisplayName,
      handleSavePurchaseOrder,
      isAdmin,
      isDemoMode,
      poApprovalThresholdGbp,
      purchaseOrders,
      quotes,
    ]
  );

  const handleUpdateCommercialVisibility = useCallback(
    async (next: CommercialVisibilitySettings): Promise<void> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const actor = currentIdentity || currentUserDisplayName || 'Estates Admin';
      const saved = await upsertCompanyCommercialVisibilitySettings(
        {
          ...next,
          orgId: effectiveOrgId,
          updatedBy: actor,
        },
        { isDemoMode, companyId: effectiveOrgId }
      );
      setCommercialVisibilitySettings(saved);
      if (typeof saved.approvalThresholdGbp === 'number') {
        setPoApprovalThresholdGbp(saved.approvalThresholdGbp);
        saveApprovalThresholdGbp(saved.approvalThresholdGbp, effectiveOrgId);
      }
      const logged = recordSessionChange(
        'update',
        'Updated Commercial Governance & Visibility Settings',
        `Internal notes: ${saved.showInternalNotesToCustomer ? 'Visible' : 'Hidden'} · Labour rates: ${
          saved.showLabourRateBreakdown ? 'Visible' : 'Consolidated'
        } · Supplier vs. Client totals: ${
          saved.showSupplierCostVsClientTotal ? 'Visible' : 'Client Only'
        } · Default markup: ${saved.defaultClientMarkupPct}%${
          typeof saved.approvalThresholdGbp === 'number'
            ? ` · PO Threshold: £${saved.approvalThresholdGbp}`
            : ''
        }.`,
        { count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, currentIdentity, currentUserDisplayName, isDemoMode]
  );

  const handleCustomerApproveQuote = useCallback(
    async (quote: ContractorQuote, notes?: string): Promise<void> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const actor = currentIdentity || currentUserDisplayName || 'Customer Approver';
      const rawQuote = quotes.find((q) => q.id === quote.id) || quote;
      const isReadOnlyApprover =
        rbacActor.isReadOnlyClientApprover && !isAdmin && !canManageJobs;
      const nowIso = new Date().toISOString();
      const saved = await recordQuoteCustomerDecision(
        rawQuote,
        {
          status: 'approved',
          customerDecisionBy: actor,
          customerDecisionAt: nowIso,
          customerDecisionNotes: notes?.trim() || undefined,
          lockedAt: nowIso,
        },
        { isDemoMode, companyId: effectiveOrgId, isReadOnlyApprover }
      );
      setQuotes((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      const logged = recordSessionChange(
        'update',
        `Customer Approved Quote ${saved.quoteNumber} v${saved.version}`.slice(0, 290),
        `Approved ${saved.contractorName} quote (£${(
          saved.clientGrossAmount ?? saved.grossAmount
        ).toFixed(2)})${notes?.trim() ? ` — "${notes.trim()}"` : ''}.`,
        { assetCode: saved.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [
      activeCompanyId,
      canManageJobs,
      currentIdentity,
      currentUserDisplayName,
      isAdmin,
      isDemoMode,
      quotes,
      rbacActor.isReadOnlyClientApprover,
    ]
  );

  const handleCustomerRequestRevision = useCallback(
    async (quote: ContractorQuote, reason: string): Promise<void> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const actor = currentIdentity || currentUserDisplayName || 'Customer Reviewer';
      const rawQuote = quotes.find((q) => q.id === quote.id) || quote;
      const isReadOnlyApprover =
        rbacActor.isReadOnlyClientApprover && !isAdmin && !canManageJobs;
      const nowIso = new Date().toISOString();
      const saved = await recordQuoteCustomerDecision(
        rawQuote,
        {
          status: 'revision_requested',
          customerDecisionBy: actor,
          customerDecisionAt: nowIso,
          revisionRequestReason: reason.trim(),
        },
        { isDemoMode, companyId: effectiveOrgId, isReadOnlyApprover }
      );
      setQuotes((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));

      // Unlock matching contractor magic links so the contractor can immediately submit Quote v2
      const linksToUnlock = contractorLinks.filter(
        (l) =>
          (rawQuote.magicLinkToken && l.token === rawQuote.magicLinkToken) ||
          (rawQuote.rfqGroupId &&
            l.rfqGroupId === rawQuote.rfqGroupId &&
            (!rawQuote.contractorId || l.contractorId === rawQuote.contractorId)) ||
          (rawQuote.calloutId &&
            l.calloutId === rawQuote.calloutId &&
            (!rawQuote.contractorId || l.contractorId === rawQuote.contractorId))
      );
      for (const ml of linksToUnlock) {
        try {
          const unlockedLink: ContractorMagicLink = {
            ...ml,
            isQuoteLocked: false,
            quoteLockReason: undefined,
            instructions: `${ml.instructions ? `${ml.instructions}\n\n` : ''}[Revision Requested ${new Date()
              .toISOString()
              .slice(0, 10)}] ${reason.trim()}`.slice(0, 2000),
            updatedAt: new Date().toISOString(),
          };
          const savedLink = await upsertCompanyContractorLink(unlockedLink, {
            isDemoMode,
            companyId: effectiveOrgId,
          });
          setContractorLinks((prev) =>
            prev.map((x) => (x.token === savedLink.token ? savedLink : x))
          );
        } catch (unlockErr) {
          console.warn('Non-blocking magic link unlock warning:', unlockErr);
        }
      }

      const logged = recordSessionChange(
        'update',
        `Quote Revision Requested: ${saved.quoteNumber} v${saved.version}`.slice(0, 290),
        `Requested revision from ${saved.contractorName}: "${reason.trim()}"${
          linksToUnlock.length > 0 ? ' (Contractor portal unlocked for revised quote submission)' : ''
        }.`,
        { assetCode: saved.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [
      activeCompanyId,
      canManageJobs,
      contractorLinks,
      currentIdentity,
      currentUserDisplayName,
      isAdmin,
      isDemoMode,
      quotes,
      rbacActor.isReadOnlyClientApprover,
    ]
  );

  const handleOpenRequestContractorRfq = useCallback(
    (seed?: {
      rfqGroupId?: string;
      title?: string;
      contractorId?: string;
      contractorName?: string;
      assetId?: string;
      assetCode?: string;
      building?: string;
      calloutId?: string;
      calloutRef?: string;
      reactiveJobId?: string;
      reactiveJobRef?: string;
      defaultJobBrief?: string;
    }) => {
      const matchedContractor = seed?.contractorId
        ? contractors.find((c) => c.id === seed.contractorId)
        : seed?.contractorName
        ? contractors.find(
            (c) => c.companyName.toLowerCase() === seed.contractorName!.toLowerCase()
          )
        : contractors[0];
      const complianceWarnings = evaluateContractorComplianceWarnings(
        matchedContractor,
        complianceDocuments
      );
      setShareContractorTarget({
        scopeType: 'rfq_quote',
        title:
          seed?.title ||
          (seed?.assetCode
            ? `RFQ: Remedial Works Quote — ${seed.assetCode}`
            : 'Request for Contractor Quote (RFQ)'),
        rfqGroupId: seed?.rfqGroupId,
        contractorId: matchedContractor?.id,
        contractorName:
          seed?.contractorName || matchedContractor?.companyName || 'Approved Contractor',
        contractorEmail: matchedContractor?.email,
        assetId: seed?.assetId,
        assetCode: seed?.assetCode,
        building: seed?.building,
        calloutId: seed?.calloutId,
        calloutRef: seed?.calloutRef,
        reactiveJobId: seed?.reactiveJobId,
        reactiveJobRef: seed?.reactiveJobRef,
        defaultJobBrief: seed?.defaultJobBrief,
        complianceWarnings,
      });
    },
    [complianceDocuments, contractors]
  );

  const handleAcceptContractorSubmission = useCallback(
    async (submission: ContractorPortalSubmission): Promise<ContractorQuote | null> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const reviewerName = currentIdentity || currentUserDisplayName || 'Estates Manager';
      const nowIso = new Date().toISOString();
      let createdQuote: ContractorQuote | null = null;

      // 1. Automatically file primary attached PDF/image AND optional attached RAMS PDF into Document Vault
      const filedDoc = buildComplianceDocumentFromSubmission(submission, reviewerName);
      const filedRamsDoc = buildRamsDocumentFromSubmission(submission, reviewerName);
      const docsToFile: ComplianceDocument[] = [filedDoc, filedRamsDoc]
        .filter((d): d is ComplianceDocument => Boolean(d))
        .map((d) => ({ ...d, orgId: effectiveOrgId }));

      if (docsToFile.length > 0) {
        setComplianceDocuments((prev) => {
          const idSet = new Set(docsToFile.map((d) => d.id));
          const next = [...docsToFile, ...prev.filter((d) => !idSet.has(d.id))];
          if (!isDemoMode) {
            saveLocalComplianceDocuments(next, effectiveOrgId);
          }
          return next;
        });
        if (!isDemoMode && user && cloudSyncStatus !== 'quota_exceeded') {
          for (const d of docsToFile) {
            saveComplianceDocumentToCloud(d, effectiveOrgId).catch((err) => {
              console.warn('Could not sync filed contractor document to cloud:', err);
            });
          }
        }
      }

      // 1a. If an insurance certificate was accepted, auto-update Contractor Passport insuranceExpiry
      if (
        submission.submissionType === 'certificate' &&
        submission.expiryDate &&
        ((submission.certificateType || '').toLowerCase().includes('insurance') ||
          (submission.certificateType || '').toLowerCase().includes('liability') ||
          filedDoc?.category === 'insurance')
      ) {
        const matchedContractor = contractors.find(
          (c) =>
            (submission.contractorId && c.id === submission.contractorId) ||
            c.companyName.toLowerCase() === submission.contractorName.toLowerCase()
        );
        if (matchedContractor) {
          handleSaveContractor({
            ...matchedContractor,
            insuranceExpiry: submission.expiryDate,
            updatedAt: nowIso,
          });
        }
      }

      // 1b. If this is a structured Contractor Quote submission, create/version a ContractorQuote record
      if (submission.submissionType === 'quote') {
        const matchingLink = contractorLinks.find((l) => l.token === submission.token);
        const builtQuote = buildQuoteFromPortalSubmission({
          submission,
          existingQuotes: quotes,
          orgId: effectiveOrgId,
          defaultClientMarkupPct: commercialVisibilitySettings.defaultClientMarkupPct,
          title: matchingLink?.title,
        });
        const priorOpen = quotes
          .filter(
            (q) =>
              q.quoteGroupId === builtQuote.quoteGroupId &&
              q.version < builtQuote.version &&
              q.status !== 'superseded'
          )
          .sort((a, b) => b.version - a.version)[0];
        const supersededPrev = priorOpen
          ? {
              ...priorOpen,
              status: 'superseded' as const,
              supersededByQuoteId: builtQuote.id,
              lockedAt: priorOpen.lockedAt || nowIso,
              updatedAt: nowIso,
            }
          : null;
        createdQuote = await handleSaveQuote(
          {
            ...builtQuote,
            quoteDocumentId: filedDoc?.id || builtQuote.quoteDocumentId,
            ramsDocumentId: filedRamsDoc?.id || builtQuote.ramsDocumentId,
          },
          supersededPrev
        );
      }

      // 2. Reconcile linked Purchase Order figures & attachment links (also fallback match by poNumber or calloutId)
      const matchedPo =
        (submission.purchaseOrderId
          ? purchaseOrders.find((p) => p.id === submission.purchaseOrderId)
          : undefined) ||
        (submission.poNumber
          ? purchaseOrders.find(
              (p) => p.poNumber.toLowerCase() === submission.poNumber!.toLowerCase()
            )
          : undefined) ||
        (submission.calloutId
          ? purchaseOrders.find(
              (p) =>
                p.calloutId === submission.calloutId &&
                p.status !== 'cancelled' &&
                p.status !== 'rejected' &&
                (!submission.contractorId || p.contractorId === submission.contractorId)
            )
          : undefined);

      if (matchedPo) {
        let updatedPo: PurchaseOrderRecord | null = null;
        if (submission.submissionType === 'quote') {
          updatedPo = {
            ...matchedPo,
            quotedAmount:
              typeof submission.quotedGrossAmount === 'number'
                ? submission.quotedGrossAmount
                : matchedPo.quotedAmount,
            quoteId: createdQuote?.id || matchedPo.quoteId,
            quoteNumber: createdQuote?.quoteNumber || matchedPo.quoteNumber,
            quoteVersion: createdQuote?.version || matchedPo.quoteVersion,
            quoteDocumentId: filedDoc?.id || matchedPo.quoteDocumentId,
            updatedAt: nowIso,
          };
        } else if (submission.submissionType === 'invoice') {
          const invGross =
            typeof submission.invoicedGrossAmount === 'number'
              ? submission.invoicedGrossAmount
              : matchedPo.invoicedGrossAmount;
          const invNet =
            typeof submission.invoicedNetAmount === 'number'
              ? submission.invoicedNetAmount
              : typeof invGross === 'number'
              ? Math.round((invGross / (1 + (matchedPo.vatRate ?? 20) / 100)) * 100) / 100
              : matchedPo.invoicedNetAmount;
          updatedPo = {
            ...matchedPo,
            invoiceNumber: submission.invoiceNumber || matchedPo.invoiceNumber,
            invoiceDate: submission.invoiceDate || matchedPo.invoiceDate,
            invoicedNetAmount: invNet,
            invoicedGrossAmount: invGross,
            invoiceDocumentId: filedDoc?.id || matchedPo.invoiceDocumentId,
            status: matchedPo.status === 'paid' ? 'paid' : 'invoiced',
            updatedAt: nowIso,
          };
        }
        if (updatedPo) {
          await handleSavePurchaseOrder(updatedPo);
        }
      }

      // 3. Reconcile linked Callout attendance/ETA status (advance callout.status & isResolved!)
      if (submission.calloutId && submission.submissionType === 'attendance_eta') {
        const matchedCallout = callouts.find((c) => c.id === submission.calloutId);
        if (matchedCallout) {
          const attendedNow =
            submission.attendanceStatus === 'attended' || submission.attendanceStatus === 'completed';
          const completedNow = submission.attendanceStatus === 'completed';
          const portalNote = `[Contractor Portal · ${nowIso.slice(0, 10)}] ${submission.submittedByName}: ${
            submission.attendanceStatus ? `Status: ${submission.attendanceStatus.replace(/_/g, ' ')}` : 'ETA update'
          }${submission.scheduledEta ? ` · ETA: ${submission.scheduledEta}` : ''}${
            submission.notes ? ` · ${submission.notes}` : ''
          }`;
          const nextStatus: CalloutRecord['status'] = completedNow
            ? 'closed'
            : attendedNow && matchedCallout.status === 'active'
            ? 'ongoing'
            : matchedCallout.status;
          const updatedCallout: CalloutRecord = {
            ...matchedCallout,
            status: nextStatus,
            isResolved: matchedCallout.isResolved || completedNow,
            resolvedDateTime:
              completedNow && !matchedCallout.resolvedDateTime
                ? nowIso
                : matchedCallout.resolvedDateTime,
            resolutionNotes:
              completedNow && submission.notes && !matchedCallout.resolutionNotes
                ? submission.notes.slice(0, 800)
                : matchedCallout.resolutionNotes,
            attendingEngineerName:
              submission.engineerName || submission.submittedByName || matchedCallout.attendingEngineerName,
            nextScheduledVisit: submission.scheduledEta || matchedCallout.nextScheduledVisit,
            contractorAttended: matchedCallout.contractorAttended || attendedNow,
            attendedDateTime:
              attendedNow && !matchedCallout.attendedDateTime ? nowIso : matchedCallout.attendedDateTime,
            engineerNotes: matchedCallout.engineerNotes
              ? `${matchedCallout.engineerNotes}\n${portalNote}`
              : portalNote,
            updatedAt: nowIso,
            updatedBy: reviewerName,
          };
          handleSaveCallout(updatedCallout);
        }
      }

      // 3b. If this is a Contractor PPM Execution submission, sign off the linked Asset/Regime automatically!
      if (submission.submissionType === 'ppm_completion' && submission.assetId) {
        const failedCount = (submission.ppmChecklistResults || []).filter((r) => !r.passed).length;
        handleConfirmPpmCompletion({
          assetIds: [submission.assetId],
          completedDate: submission.ppmCompletedDate || nowIso.slice(0, 10),
          scheduleMode: 'fixed_schedule',
          performedBy: submission.engineerName
            ? `${submission.contractorName} (${submission.engineerName})`
            : submission.contractorName,
          performedByType: 'contractor',
          contractorId: submission.contractorId,
          workOrderNumber: submission.poNumber || submission.calloutRef,
          conditionFound:
            submission.ppmConditionFound ||
            (failedCount > 0 ? 'Remedial Action Required' : 'Satisfactory'),
          notes:
            submission.notes ||
            `Contractor PPM signed off via Magic Link by ${submission.submittedByName}.`,
          documentIds: filedDoc ? [filedDoc.id] : undefined,
          certificateSummary: filedDoc ? `${filedDoc.certificateType || filedDoc.title}` : undefined,
          certificateOutcome: submission.outcome,
          regimeId: submission.ppmRegimeId,
          regimeName: submission.ppmRegimeName,
          checklistResults: submission.ppmChecklistResults?.map((step, idx) => ({
            stepId: step.stepId || `portal-step-${idx + 1}`,
            label: step.label,
            value: step.value ?? (step.passed ? 'Pass' : 'Fail'),
            passed: step.passed,
            unit: step.unit,
            breachReason: step.breachReason,
            notes: step.notes,
          })),
          failedStepCount: failedCount,
          holdNextDueOnFail: true,
        });
      }

      // 4. Mark submission accepted and persist review state
      const accepted: ContractorPortalSubmission = {
        ...submission,
        linkedQuoteId: createdQuote?.id || submission.linkedQuoteId,
        purchaseOrderId: matchedPo?.id || submission.purchaseOrderId,
        poNumber: matchedPo?.poNumber || submission.poNumber,
        reviewStatus: 'accepted',
        reviewedBy: reviewerName,
        reviewedAt: nowIso,
        reviewNotes: undefined,
        filedDocumentId: filedDoc?.id || filedRamsDoc?.id,
        updatedAt: nowIso,
      };
      const savedSub = await saveCompanyContractorSubmissionReview(accepted, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setContractorSubmissions((prev) =>
        prev.map((item) => (item.id === savedSub.id ? savedSub : item))
      );

      const logged = recordSessionChange(
        'update',
        `Contractor Submission Accepted: ${submission.contractorName}`.slice(0, 290),
        `Accepted ${submission.submissionType} from ${submission.submittedByName}${
          createdQuote ? ` · Filed ${createdQuote.quoteNumber} v${createdQuote.version}` : ''
        }${matchedPo ? ` for ${matchedPo.poNumber}` : ''}${
          docsToFile.length > 0
            ? ` · Auto-filed ${docsToFile.map((d) => d.fileName).join(' + ')} to Document Vault`
            : ''
        }.`,
        { assetCode: submission.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
      return createdQuote;
    },
    [
      activeCompanyId,
      callouts,
      cloudSyncStatus,
      commercialVisibilitySettings.defaultClientMarkupPct,
      contractorLinks,
      contractors,
      currentIdentity,
      currentUserDisplayName,
      handleConfirmPpmCompletion,
      handleSaveCallout,
      handleSaveContractor,
      handleSavePurchaseOrder,
      handleSaveQuote,
      isDemoMode,
      purchaseOrders,
      quotes,
      user,
    ]
  );

  const handleAcceptAndConvertQuoteSubmission = useCallback(
    async (submission: ContractorPortalSubmission): Promise<void> => {
      const filedQuote = await handleAcceptContractorSubmission(submission);
      if (filedQuote) {
        await handleConvertQuoteToPo(filedQuote);
      }
    },
    [handleAcceptContractorSubmission, handleConvertQuoteToPo]
  );

  const handleRejectContractorSubmission = useCallback(
    async (submission: ContractorPortalSubmission, reason: string): Promise<void> => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const reviewerName = currentIdentity || currentUserDisplayName || 'Estates Manager';
      const nowIso = new Date().toISOString();
      const rejected: ContractorPortalSubmission = {
        ...submission,
        reviewStatus: 'rejected',
        reviewedBy: reviewerName,
        reviewedAt: nowIso,
        reviewNotes: reason.trim() || 'Revision requested by Estates team.',
        updatedAt: nowIso,
      };
      const savedSub = await saveCompanyContractorSubmissionReview(rejected, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
      setContractorSubmissions((prev) =>
        prev.map((item) => (item.id === savedSub.id ? savedSub : item))
      );

      const logged = recordSessionChange(
        'update',
        `Contractor Revision Requested: ${submission.contractorName}`.slice(0, 290),
        `Returned ${submission.submissionType} from ${submission.submittedByName}: ${rejected.reviewNotes}`,
        { assetCode: submission.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, currentIdentity, currentUserDisplayName, isDemoMode]
  );

  // Multi-Frequency PPM Regime CRUD handlers
  const handleSavePpmRegime = useCallback(
    async (regime: AssetPpmRegime): Promise<void> => {
      if (!requireAuthOrDemo('manage PPM regimes')) return;
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const normalizedRegime: AssetPpmRegime = {
        ...regime,
        orgId: effectiveOrgId,
        updatedAt: new Date().toISOString(),
      };
      const nextRegimes = [
        ...ppmRegimes.filter((r) => r.id !== normalizedRegime.id),
        normalizedRegime,
      ];
      setPpmRegimes(nextRegimes);
      await upsertCompanyPpmRegime(normalizedRegime, {
        isDemoMode,
        companyId: effectiveOrgId,
      });

      // Keep parent asset summary nextDueDate / frequency synced to earliest active regime
      const targetAsset = assets.find((a) => a.id === normalizedRegime.assetId);
      if (targetAsset) {
        const assetRegimes = nextRegimes.filter((r) => r.assetId === targetAsset.id);
        const syncedAsset = syncAssetSummaryFromRegimes(targetAsset, assetRegimes);
        setAssets((prev) => prev.map((a) => (a.id === syncedAsset.id ? syncedAsset : a)));
        setViewingPassportAsset((prev) => (prev && prev.id === syncedAsset.id ? syncedAsset : prev));
        if (!isDemoMode && user) {
          seedAssetsToCloud([syncedAsset], currentIdentity).catch((err) => {
            console.error('Cloud asset regime summary sync error:', err);
          });
          seedPpmSchedulesToCloud(extractPpmScheduleItems([syncedAsset])).catch((err) => {
            console.warn('Cloud ppm_schedules regime sync warning:', err);
          });
        }
      }

      const logged = recordSessionChange(
        'update',
        `PPM Regime Saved: ${normalizedRegime.regimeName}`.slice(0, 290),
        `${normalizedRegime.frequency} (${normalizedRegime.sfg20Tier}) · Next due: ${normalizedRegime.nextDueDate || 'Not set'}${normalizedRegime.assignedTo ? ` · Assigned: ${normalizedRegime.assignedTo}` : ''}`.slice(0, 3800),
        { assetCode: targetAsset?.assetCode, count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [activeCompanyId, assets, currentIdentity, isDemoMode, ppmRegimes, requireAuthOrDemo, user]
  );

  const handleDeletePpmRegime = useCallback(
    async (regimeId: string): Promise<void> => {
      if (!requireAuthOrDemo('delete PPM regimes')) return;
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const existing = ppmRegimes.find((r) => r.id === regimeId);
      const nextRegimes = ppmRegimes.filter((r) => r.id !== regimeId);
      setPpmRegimes(nextRegimes);
      await removeCompanyPpmRegime(regimeId, {
        isDemoMode,
        companyId: effectiveOrgId,
      });

      if (existing) {
        const targetAsset = assets.find((a) => a.id === existing.assetId);
        if (targetAsset) {
          const remaining = nextRegimes.filter((r) => r.assetId === targetAsset.id);
          if (remaining.length > 0) {
            const syncedAsset = syncAssetSummaryFromRegimes(targetAsset, remaining);
            setAssets((prev) => prev.map((a) => (a.id === syncedAsset.id ? syncedAsset : a)));
            setViewingPassportAsset((prev) =>
              prev && prev.id === syncedAsset.id ? syncedAsset : prev
            );
            if (!isDemoMode && user) {
              seedAssetsToCloud([syncedAsset], currentIdentity).catch((err) => {
                console.error('Cloud asset regime delete sync error:', err);
              });
            }
          }
        }
        const logged = recordSessionChange(
          'delete',
          `PPM Regime Removed: ${existing.regimeName}`.slice(0, 290),
          `Deleted ${existing.frequency} regime (${existing.sfg20Tier}).`,
          { count: 1, userName: currentIdentity, skipPersistence: isDemoMode }
        );
        setSessionChanges((prev) => [logged, ...prev]);
      }
    },
    [activeCompanyId, assets, currentIdentity, isDemoMode, ppmRegimes, requireAuthOrDemo, user]
  );

  // Exit Interactive Live Demo and restore clean local state
  const handleExitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    setIsDemoTourOpen(false);
    setDemoTourStepIndex(0);
    setDemoReadOnlyAction(null);
    setIsRequestAccessOpen(false);
    setViewingPassportAsset(null);
    setViewingContractorPassport(null);
    setViewingCalloutDetail(null);
    setIsEmergencyDirectoryOpen(false);
    setIsEngineerMobileOpen(false);
    setQrStickerAssets(null);
    setIsFrameworkGuideOpen(false);
    setIsUserGuideOpen(false);
    setSelectedIds([]);
    setFilters(INITIAL_FILTERS);
    setActiveView(isRealSuperAdmin && !activeImpersonatedMember ? 'companies' : 'home');

    setAssets(loadStoredAssets(activeCompanyId));
    setContractors(loadStoredContractors(activeCompanyId));
    setCallouts(loadCalloutsFromStorage(activeCompanyId));
    setReactiveJobs(
      loadLocalReactiveJobs(activeCompanyId, {
        seedIfEmpty: activeCompanyId === DEFAULT_COMPANY_ID,
      })
    );
    setPersonalJobs(
      user ? loadPersonalJobsForUser(user.uid, activeCompanyId, activePersonalJobsMemberId) : []
    );
    setAssignedByMeJobs(
      user && canManageJobs ? loadAssignedPersonalJobsByManager(user.uid, activeCompanyId) : []
    );
    setSessionChanges(loadSessionChanges(activeCompanyId));
  }, [activeCompanyId, user, activePersonalJobsMemberId, canManageJobs, isRealSuperAdmin, activeImpersonatedMember]);

  // Guided Tour step selection & interactive showcase shortcuts
  const handleSelectDemoTourStep = useCallback((nextIndex: number) => {
    const bounded = Math.max(0, Math.min(DEMO_TOUR_STEPS.length - 1, nextIndex));
    setDemoTourStepIndex(bounded);
    const targetStep = DEMO_TOUR_STEPS[bounded];
    if (targetStep) {
      setActiveView(targetStep.targetView);
    }
  }, []);

  const handleToggleGuidedTour = useCallback(() => {
    if (isDemoTourOpen) {
      setIsDemoTourOpen(false);
      return;
    }
    const matchingStepIndex = DEMO_TOUR_STEPS.findIndex((s) => s.targetView === activeView);
    if (matchingStepIndex >= 0) {
      setDemoTourStepIndex(matchingStepIndex);
    } else {
      setDemoTourStepIndex(0);
      setActiveView('home');
    }
    setIsDemoTourOpen(true);
  }, [isDemoTourOpen, activeView]);

  const handleOpenAssetMaintenanceLog = useCallback(
    (asset: AssetItem, callout?: CalloutRecord, reactiveJobId?: string | null) => {
      setViewingCalloutDetail(null);
      setViewingPassportAsset(null);
      setEditingAssetInitialTab('logs');
      setEditingAssetHighlightCalloutId(callout?.id ?? null);
      setEditingAssetHighlightReactiveJobId(reactiveJobId ?? null);
      setEditingAsset(asset);
    },
    []
  );

  const handleOpenAssetBreakdownAudit = useCallback(
    (
      asset: AssetItem,
      options?: { calloutId?: string | null; reactiveJobId?: string | null }
    ) => {
      setViewingCalloutDetail(null);
      setPassportInitialTab('logs');
      setPassportHighlightCalloutId(options?.calloutId ?? null);
      setPassportHighlightReactiveJobId(options?.reactiveJobId ?? null);
      setViewingPassportAsset(asset);
    },
    []
  );

  const handleDemoTourTryAction = useCallback(
    (actionId: DemoTourTryActionId) => {
      if (actionId === 'open-sample-passport') {
        const sampleAsset =
          assets.find((a) => !a.isVirtualParent && a.assetCode.toLowerCase().includes('boil')) ||
          assets.find((a) => !a.isVirtualParent);
        if (sampleAsset) {
          setViewingPassportAsset(sampleAsset);
        } else {
          setActiveView('table');
          setIsNewAssetOpen(true);
        }
      } else if (actionId === 'open-sample-asset-history') {
        const boilerAsset = assets.find(
          (a) => !a.isVirtualParent && a.assetCode.toLowerCase().includes('boil')
        );
        const preferredCallout =
          (boilerAsset &&
            linkedCallouts.find(
              (c) =>
                c.assetId === boilerAsset.id && (c.status === 'active' || c.status === 'ongoing')
            )) ||
          (boilerAsset && linkedCallouts.find((c) => c.assetId === boilerAsset.id)) ||
          linkedCallouts.find((c) => c.status === 'active' && c.priority === 'Emergency') ||
          linkedCallouts.find((c) => c.status === 'active' || c.status === 'ongoing') ||
          linkedCallouts[0];
        const targetAsset =
          (preferredCallout
            ? findAssetForCallout(preferredCallout, assets, { allowFallback: true })
            : null) ||
          boilerAsset ||
          assets.find((a) => !a.isVirtualParent);
        if (targetAsset) {
          handleOpenAssetMaintenanceLog(targetAsset, preferredCallout);
        } else {
          setActiveView('table');
        }
      } else if (actionId === 'open-qr-stickers') {
        const sampleBatch = assets.filter((a) => !a.isVirtualParent).slice(0, 12);
        setQrStickerAssets(sampleBatch.length > 0 ? sampleBatch : assets);
      } else if (actionId === 'try-complete-ppm') {
        const dueAsset =
          assets.find(
            (a) =>
              !a.isVirtualParent &&
              Boolean(a.nextDueDate) &&
              a.nextDueDate !== 'Unscheduled'
          ) || assets.find((a) => !a.isVirtualParent);
        if (dueAsset) {
          handleOpenSinglePpmComplete(dueAsset);
        }
      } else if (actionId === 'export-ppm-schedule') {
        void handleExportPpmSchedule();
      } else if (actionId === 'open-emergency-directory') {
        setIsEmergencyDirectoryOpen(true);
      } else if (actionId === 'open-reactive-popout') {
        setActiveView('reactive');
        setReactivePopoutTrigger((n) => n + 1);
      } else if (actionId === 'open-engineer-mobile') {
        setIsEngineerMobileOpen(true);
      } else if (actionId === 'open-sample-callout') {
        const sampleCallout =
          linkedCallouts.find((c) => c.status === 'active' && c.priority === 'Emergency') ||
          linkedCallouts.find((c) => c.status === 'active') ||
          linkedCallouts[0];
        if (sampleCallout) {
          setViewingCalloutDetail(sampleCallout);
        } else {
          setActiveView('reactive');
          setNewJobDefaultType('contractor');
          setNewJobInitialContext(null);
          setIsNewCalloutOpen(true);
        }
      } else if (actionId === 'open-new-callout') {
        setActiveView('reactive');
        setPreselectedAssetIdForCallout(undefined);
        setNewJobDefaultType(undefined);
        setNewJobInitialContext(null);
        setIsNewCalloutOpen(true);
      } else if (actionId === 'open-new-personal-job') {
        setActiveView('my-jobs');
        handleOpenNewPersonalJob('aware');
      } else if (actionId === 'open-data-hub-exports') {
        setDataHubInitialTab('exports');
        setActiveView('data-hub');
      } else if (actionId === 'open-customize-nav') {
        setActiveView('customize-nav');
      } else if (actionId === 'open-standards-guide') {
        setIsFrameworkGuideOpen(true);
      } else if (actionId === 'open-user-guide') {
        setIsUserGuideOpen(true);
      } else if (actionId === 'download-compliance-pdf' || actionId === 'download-sample-pdf') {
        void handleExportPdf();
      }
    },
    [
      assets,
      linkedCallouts,
      handleOpenAssetMaintenanceLog,
      handleOpenSinglePpmComplete,
      handleExportPpmSchedule,
      handleExportPdf,
      handleOpenNewPersonalJob,
    ]
  );

  // Memoized derived badge counts & stable references for React.memo child views
  const activeCalloutsCount = useMemo(
    () => callouts.reduce((count, c) => count + (c.status === 'active' ? 1 : 0), 0),
    [callouts]
  );

  const personalJobsOpenCount = useMemo(
    () => personalJobs.reduce((count, j) => count + (j.stage !== 'completed' ? 1 : 0), 0),
    [personalJobs]
  );

  const headerCompanies = useMemo(
    () => (!isDemoMode && user && isRealSuperAdmin ? companies : EMPTY_COMPANIES),
    [isDemoMode, user, isRealSuperAdmin, companies]
  );

  const highlightedTourView = useMemo(
    () =>
      isDemoTourOpen
        ? DEMO_TOUR_STEPS[demoTourStepIndex]?.targetView ?? null
        : null,
    [isDemoTourOpen, demoTourStepIndex]
  );

  const handleOpenNewAssetModal = useCallback(() => {
    setIsNewAssetOpen(true);
  }, []);

  const handleOpenUploadModal = useCallback(() => {
    if (blockIfDemo('import an Excel asset register')) return;
    setIsUploadOpen(true);
  }, [blockIfDemo]);

  const handleOpenPpmScheduleImportModal = useCallback(() => {
    if (blockIfDemo('import or modify a PPM schedule')) return;
    setIsPpmScheduleImportOpen(true);
  }, [blockIfDemo]);

  const handleOpenContractorImportModal = useCallback(() => {
    if (blockIfDemo('import contractors into the directory')) return;
    setIsContractorImportModalOpen(true);
  }, [blockIfDemo]);

  const handleOpenQRStickerSheet = useCallback(() => {
    setQrStickerAssets(filteredAssets.length > 0 ? filteredAssets : assets);
  }, [filteredAssets, assets]);

  const [helpdeskInitialSectionId, setHelpdeskInitialSectionId] = useState<string | null>(null);
  const [floatingHelpdeskSignal, setFloatingHelpdeskSignal] = useState<{
    nonce: number;
    prefillQuestion?: string;
  } | null>(null);
  const [helpdeskLearnedQas, setHelpdeskLearnedQas] = useState<HelpdeskLearnedQa[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetchApprovedLearnedQas(Boolean(user && !isDemoMode)).then((items) => {
      if (!cancelled) setHelpdeskLearnedQas(items);
    });
    return () => {
      cancelled = true;
    };
  }, [user, isDemoMode]);

  const helpdeskUserRole: HelpdeskRoleTag = useMemo(() => {
    if (isSuperAdmin && !isDemoMode) return 'super_admin';
    if (rbacActor.baseRole === 'engineer') return 'engineer';
    if (rbacActor.baseRole === 'standard_user') return 'standard_user';
    if (portalRole === 'manager') return 'manager';
    return 'admin';
  }, [isSuperAdmin, isDemoMode, rbacActor.baseRole, portalRole]);

  const physicalAssetsOnly = useMemo(
    () => assets.filter((a) => !a.isVirtualParent),
    [assets]
  );

  const comparingRfqQuotes = useMemo(
    () => (comparingRfqGroupId ? quotes.filter((q) => q.rfqGroupId === comparingRfqGroupId) : []),
    [quotes, comparingRfqGroupId]
  );

  const customerCommercialQuotes = useMemo(
    () =>
      customerCommercialScope
        ? quotes.filter((q) =>
            customerCommercialScope.quotes.some(
              (sq) => sq.id === q.id || sq.quoteGroupId === q.quoteGroupId
            )
          )
        : [],
    [quotes, customerCommercialScope]
  );

  const customerCommercialPurchaseOrders = useMemo(
    () =>
      customerCommercialScope
        ? purchaseOrders.filter(
            (po) =>
              customerCommercialScope.purchaseOrders.some((spo) => spo.id === po.id) ||
              customerCommercialScope.quotes.some((sq) => po.quoteId === sq.id)
          )
        : [],
    [purchaseOrders, customerCommercialScope]
  );

  const previewContractorSubmissions = useMemo(
    () =>
      previewContractorLink
        ? contractorSubmissions.filter((s) => s.token === previewContractorLink.token)
        : [],
    [contractorSubmissions, previewContractorLink]
  );

  const handleOpenFrameworkGuideModal = useCallback(() => setIsFrameworkGuideOpen(true), []);
  const handleOpenUserGuideModal = useCallback(() => {
    setHelpdeskInitialSectionId(null);
    setActiveView('helpdesk');
  }, []);
  const handleOpenHelpdeskSection = useCallback((sectionId?: string) => {
    setHelpdeskInitialSectionId(sectionId || null);
    setActiveView('helpdesk');
  }, []);
  const handleOpenFloatingHelpdesk = useCallback((prefillQuestion?: string) => {
    setFloatingHelpdeskSignal({ nonce: Date.now(), prefillQuestion });
  }, []);

  const handleOpenBatchEditModal = useCallback(() => {
    setIsBatchOpen(true);
  }, []);

  const handleOpenBatchDeleteModal = useCallback(() => {
    setIsBatchDeleteConfirmOpen(true);
  }, []);

  const handleClearAssetSelection = useCallback(() => setSelectedIds([]), []);

  const handleCompleteTableSelectedPpms = useCallback(
    (selected: AssetItem[]) => {
      if (selected.length === 0) return;
      handleOpenBulkPpmComplete(
        {
          mode: 'bulk',
          assets: selected,
          title: `Mark ${selected.length} Selected PPM${selected.length === 1 ? '' : 's'} Done`,
          subtitle: 'Asset Register multi-select batch',
          defaultPerformedBy: currentIdentity,
          initialSelectedAssetIds: selected.map((a) => a.id),
        },
        'mark selected PPMs as done'
      );
    },
    [currentIdentity, handleOpenBulkPpmComplete]
  );

  const handleCompleteHeaderSelectedPpms = useCallback(() => {
    const selectedSet = new Set(selectedIds);
    const selected = assets.filter((a) => selectedSet.has(a.id));
    handleCompleteTableSelectedPpms(selected);
  }, [assets, selectedIds, handleCompleteTableSelectedPpms]);

  const handleCloneSelectedAssets = useCallback(() => {
    const selectedSet = new Set(selectedIds);
    const selected = assets.filter((a) => selectedSet.has(a.id));
    if (selected.length > 0) setAssetsToClone(selected);
  }, [assets, selectedIds]);

  const handleHeaderSetActiveView = useCallback(
    (rawNextView: AppViewId) => {
      const normalized: AppViewId = rawNextView === 'callouts' ? 'reactive' : rawNextView;
      if (isDemoMode && normalized === 'companies') return;
      if (normalized === 'companies') {
        if (!user || !isRealSuperAdmin) return;
        setImpersonatedMember(null);
      }
      const guarded = resolveGuardedView(normalized, rbacActor);
      const nextView = guarded.view;
      if (guarded.redirected) {
        setRbacRedirectNotice(
          `Access to "${guarded.deniedView}" is restricted for ${formatRbacBaseRoleLabel(rbacActor.baseRole)} role.`
        );
      }
      if (nextView !== 'customize-nav') {
        lastWorkspaceViewRef.current = nextView;
      }
      setActiveView(nextView);
      if (isDemoMode || isDemoTourOpen) {
        const matchingStepIndex = DEMO_TOUR_STEPS.findIndex((s) => s.targetView === nextView);
        if (matchingStepIndex >= 0) {
          setDemoTourStepIndex(matchingStepIndex);
        }
      }
    },
    [isDemoMode, isDemoTourOpen, user, isRealSuperAdmin, rbacActor]
  );

  // Per-User Navigation Bar Customization State (persisted locally per user/demo scope)
  const navLayoutScopeKey = isDemoMode
    ? 'demo'
    : activeImpersonatedMember
    ? `impersonated_${activeCompanyId}_${activeImpersonatedMember.id}`
    : user?.uid || 'guest';
  const [navigationLayout, setNavigationLayout] = useState<NavigationLayoutConfig>(() =>
    loadNavigationLayout(navLayoutScopeKey)
  );

  useEffect(() => {
    setNavigationLayout(loadNavigationLayout(navLayoutScopeKey));
  }, [navLayoutScopeKey]);

  const handleChangeNavigationLayout = useCallback(
    (nextLayout: NavigationLayoutConfig) => {
      setNavigationLayout(nextLayout);
      saveNavigationLayout(navLayoutScopeKey, nextLayout);
      if (isRealSuperAdmin) return;
      recordSessionChange(
        'update',
        'Navigation Bar Layout Updated',
        `Saved customised top-bar navigation layout (${nextLayout.main.length} pinned, ${nextLayout.dropdown.length} in menu, ${nextLayout.hidden.length} hidden).`,
        {
          userName: currentIdentity,
          companyId: isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId,
          skipPersistence: isDemoMode,
        }
      );
    },
    [activeCompanyId, currentIdentity, isDemoMode, isRealSuperAdmin, navLayoutScopeKey]
  );

  const handleCloseNavigationCustomizer = useCallback(() => {
    setActiveView(lastWorkspaceViewRef.current || 'home');
  }, []);

  const handleHeaderSwitchCompany = useMemo(
    () =>
      !isDemoMode && user && isRealSuperAdmin
        ? (companyId: string) => handleSwitchCompany(companyId, true)
        : undefined,
    [isDemoMode, user, isRealSuperAdmin, handleSwitchCompany]
  );

  // Super Admin "Switch User" Testing Mode Handlers (in-memory only, strictly gated to real Super Admin)
  const handleStartImpersonation = useCallback(
    (member: ManagedTeamMember) => {
      if (!isRealSuperAdmin || isDemoMode || member.status === 'suspended') return;
      const targetRole = normalizeCompanyMemberRole(member.role);
      setImpersonatedMember(member);
      const targetCompany = companies.find((c) => c.id === activeCompanyId);
      void logImpersonationAsSuperAdmin({
        phase: 'start',
        companyId: activeCompanyId,
        companyName: targetCompany?.name || activeCompanyId,
        impersonatedUserId: member.id,
        impersonatedUserName: member.name,
      }).catch(() => {});
      setActiveView((prev) => {
        if (prev === 'companies') return 'home';
        if (prev === 'users' && targetRole !== 'company_admin') return 'home';
        return prev;
      });
    },
    [isRealSuperAdmin, isDemoMode, companies, activeCompanyId]
  );

  const handleExitImpersonation = useCallback(() => {
    if (activeImpersonatedMember) {
      const targetCompany = companies.find((c) => c.id === activeCompanyId);
      void logImpersonationAsSuperAdmin({
        phase: 'end',
        companyId: activeCompanyId,
        companyName: targetCompany?.name || activeCompanyId,
        impersonatedUserId: activeImpersonatedMember.id,
        impersonatedUserName: activeImpersonatedMember.name,
      }).catch(() => {});
    }
    setImpersonatedMember(null);
  }, [activeImpersonatedMember, companies, activeCompanyId]);

  const handleOpenCloudSyncModal = useCallback(() => {
    if (blockIfDemo('manage cloud sync and backups')) return;
    setIsCloudSyncModalOpen(true);
  }, [blockIfDemo]);

  const handleHeaderSignIn = useCallback(
    () => handleOpenSignInModal('sign in to your estates account'),
    [handleOpenSignInModal]
  );

  const handleResetAssetFilters = useCallback(() => setFilters(INITIAL_FILTERS), []);

  const handleEditAssetFromTable = useCallback((asset: AssetItem) => {
    setEditingAssetInitialTab('details');
    setEditingAssetHighlightCalloutId(null);
    setEditingAssetHighlightReactiveJobId(null);
    setEditingAsset(asset);
  }, []);

  const handleOpenSingleQrSticker = useCallback((asset: AssetItem) => setQrStickerAssets([asset]), []);
  const handleOpenBatchQrStickers = useCallback((batch: AssetItem[]) => setQrStickerAssets(batch), []);
  // Unified Relational Drawer Stack, Visual Connection Map & Bidirectional Linking State
  const drawerStackCtrl = useDrawerStack({ syncUrl: true });
  const [viewingPpmSchedule, setViewingPpmSchedule] = useState<AssetPpmRegime | null>(null);
  const [viewingStackReactiveJob, setViewingStackReactiveJob] =
    useState<ReactiveBreakdownJob | null>(null);
  const [connectionMapTarget, setConnectionMapTarget] =
    useState<ConnectionMapFocusTarget | null>(null);
  const [escalatingPersonalJobId, setEscalatingPersonalJobId] = useState<string | null>(null);
  const deepLinkCompletedRef = useRef<boolean>(false);

  const relationalTenantId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;

  const allPersonalJobs = useMemo<PersonalJob[]>(() => {
    const map = new Map<string, PersonalJob>();
    for (const j of personalJobs) map.set(j.id, j);
    for (const j of assignedByMeJobs) {
      if (!map.has(j.id)) map.set(j.id, j);
    }
    return Array.from(map.values());
  }, [personalJobs, assignedByMeJobs]);

  const relationalDataset = useMemo<RelationalDataset>(
    () => ({
      assets,
      contractors,
      ppmRegimes,
      callouts: linkedCallouts,
      reactiveJobs: effectiveReactiveJobs,
      personalJobs: allPersonalJobs,
      quotes,
      purchaseOrders,
      costCodes,
      documents: complianceDocuments,
    }),
    [
      assets,
      contractors,
      ppmRegimes,
      linkedCallouts,
      effectiveReactiveJobs,
      allPersonalJobs,
      quotes,
      purchaseOrders,
      costCodes,
      complianceDocuments,
    ]
  );

  const handleExportGroupAuditBundlePdf = useCallback(
    async (groupInput: AssetGroupSummary | AssetGroupRollupCard) => {
      const summary: AssetGroupSummary = {
        id: groupInput.id,
        name: groupInput.name,
        code: groupInput.code,
        building: groupInput.building,
        location: groupInput.location,
        assetSystem: groupInput.assetSystem,
        isExplicitParent: 'isExplicitParent' in groupInput ? groupInput.isExplicitParent : groupInput.groupKind === 'explicit',
        groupKind: groupInput.groupKind,
        memberAssets: groupInput.memberAssets,
      };
      const a360 = buildAsset360Data({
        mode: 'group',
        activeGroup: summary,
        dataset: relationalDataset,
        documents: complianceDocuments,
        changeLogs: sessionChanges,
        tenantId: relationalTenantId,
      });
      const { exportAsset360AuditBundlePdf } = await import('./utils/asset360AuditBundlePdf');
      const fileName = exportAsset360AuditBundlePdf(a360, {
        companyName: activeCompany?.name || DEFAULT_COMPANY_NAME,
        exportedBy: currentIdentity || currentUserDisplayName || 'Estates Team',
      });
      const logged = recordSessionChange(
        'export',
        `Group Audit Bundle Exported (${summary.name})`.slice(0, 290),
        `Exported SHA-256 tamper-evident PDF (${summary.memberAssets.length} assets): ${fileName}`,
        { assetCode: summary.code, count: summary.memberAssets.length, userName: currentIdentity, skipPersistence: isDemoMode }
      );
      setSessionChanges((prev) => [logged, ...prev]);
    },
    [
      activeCompany?.name,
      complianceDocuments,
      currentIdentity,
      currentUserDisplayName,
      isDemoMode,
      relationalDataset,
      relationalTenantId,
      sessionChanges,
    ]
  );

  const clearAllEntityDrawers = useCallback(() => {
    setViewingPassportAsset(null);
    setViewingContractorPassport(null);
    setViewingCalloutDetail(null);
    setViewingPpmSchedule(null);
    setViewingStackReactiveJob(null);
    setIsPurchaseOrderModalOpen(false);
    setEditingPurchaseOrder(null);
    setPurchaseOrderPrefill(null);
    setIsPersonalJobModalOpen(false);
    setPersonalJobToEdit(null);
    setIsQuoteEditorOpen(false);
    setEditingQuote(null);
    setRevisionBaseQuote(null);
    setQuoteEditorSeed(null);
  }, []);

  const openConnectionMap = useCallback(
    (type: RelationalEntityType, id: string, label?: string) => {
      clearAllEntityDrawers();
      drawerStackCtrl.closeAll();
      setConnectionMapTarget({ type, id, label: label || id });
    },
    [clearAllEntityDrawers, drawerStackCtrl]
  );

  const handleEscalatePersonalJobToCallout = useCallback(
    (jobOrId: PersonalJob | string) => {
      const job =
        typeof jobOrId === 'string'
          ? allPersonalJobs.find((j) => j.id === jobOrId)
          : jobOrId;
      if (!job) return;
      setConnectionMapTarget(null);
      setIsPersonalJobModalOpen(false);
      setPersonalJobToEdit(null);
      setEscalatingPersonalJobId(job.id);
      setPreselectedAssetIdForCallout(job.linkedAssetId);
      setNewJobDefaultType('contractor');
      setNewJobInitialContext({
        description: job.notes ? `${job.title} — ${job.notes}` : job.title,
        site: job.linkedBuilding,
        priority:
          job.priority === 'Urgent'
            ? 'Emergency'
            : job.priority === 'High'
            ? 'Urgent'
            : 'Routine',
      });
      setIsNewCalloutOpen(true);
    },
    [allPersonalJobs]
  );

  const handleRaisePoFromPersonalJob = useCallback(
    (jobOrId: PersonalJob | string) => {
      const job =
        typeof jobOrId === 'string'
          ? allPersonalJobs.find((j) => j.id === jobOrId)
          : jobOrId;
      if (!job) return;
      setConnectionMapTarget(null);
      setIsPersonalJobModalOpen(false);
      setPersonalJobToEdit(null);
      handleOpenCreatePo({
        title: job.title,
        assetId: job.linkedAssetId,
        assetCode: job.linkedAssetCode,
        building: job.linkedBuilding,
        calloutId: job.linkedCalloutId,
        calloutRef: job.linkedCalloutRef,
        personalJobId: job.id,
        personalJobTitle: job.title,
        contractorId: job.linkedContractorId,
        contractorName: job.linkedContractorName,
      });
    },
    [allPersonalJobs, handleOpenCreatePo]
  );

  const applyDrawerEntry = useCallback(
    (entry: DrawerStackEntry | null) => {
      clearAllEntityDrawers();
      if (!entry) return;

      if (entry.type === 'asset') {
        const found = resolveAssetFromFields(assets, entry.id, entry.id);
        if (found) {
          setPassportInitialTab(
            (entry.initialTab as
              | 'overview'
              | 'ppm'
              | 'compliance'
              | 'documents'
              | 'costing'
              | 'ownership'
              | 'logs') || 'overview'
          );
          setViewingPassportAsset(found);
        }
      } else if (entry.type === 'contractor') {
        const found = resolveContractorFromFields(contractors, entry.id, entry.label);
        if (found) setViewingContractorPassport(found);
      } else if (entry.type === 'ppm') {
        const found = resolvePpmRegimeById(entry.id, ppmRegimes, assets, relationalTenantId);
        if (found) setViewingPpmSchedule(found);
      } else if (entry.type === 'callout') {
        const found = linkedCallouts.find((c) => c.id === entry.id);
        if (found) setViewingCalloutDetail(found);
      } else if (entry.type === 'reactive') {
        const found = effectiveReactiveJobs.find((j) => j.id === entry.id);
        if (found) setViewingStackReactiveJob(found);
      } else if (entry.type === 'personal_job') {
        const found = allPersonalJobs.find((j) => j.id === entry.id);
        if (found) {
          setPersonalJobToEdit(found);
          setPersonalJobDefaultStage(found.stage);
          setIsPersonalJobModalOpen(true);
        }
      } else if (entry.type === 'quote') {
        const found = quotes.find((q) => q.id === entry.id);
        if (found) {
          setEditingQuote(found);
          setRevisionBaseQuote(null);
          setQuoteEditorSeed(null);
          setIsQuoteEditorOpen(true);
        }
      } else if (entry.type === 'po') {
        const found = purchaseOrders.find((p) => p.id === entry.id);
        if (found) {
          setEditingPurchaseOrder(found);
          setPurchaseOrderPrefill(null);
          setIsPurchaseOrderModalOpen(true);
        }
      } else if (entry.type === 'cost_code') {
        const found = costCodes.find((c) => c.id === entry.id);
        if (found) {
          setActiveView('job-costing');
        }
      } else if (entry.type === 'document') {
        const found = complianceDocuments.find((d) => d.id === entry.id);
        if (found) {
          if (found.downloadUrl && found.downloadUrl.startsWith('http')) {
            window.open(found.downloadUrl, '_blank', 'noopener,noreferrer');
          } else {
            setActiveView('document-vault');
          }
        }
      }
    },
    [
      clearAllEntityDrawers,
      assets,
      contractors,
      ppmRegimes,
      linkedCallouts,
      effectiveReactiveJobs,
      allPersonalJobs,
      quotes,
      purchaseOrders,
      costCodes,
      complianceDocuments,
      relationalTenantId,
    ]
  );

  const getCurrentOpenDrawerEntry = useCallback((): DrawerStackEntry | null => {
    if (isPurchaseOrderModalOpen && editingPurchaseOrder) {
      return {
        type: 'po',
        id: editingPurchaseOrder.id,
        label: editingPurchaseOrder.poNumber,
      };
    }
    if (isQuoteEditorOpen && editingQuote) {
      return {
        type: 'quote',
        id: editingQuote.id,
        label: editingQuote.quoteNumber,
      };
    }
    if (isPersonalJobModalOpen && personalJobToEdit) {
      return {
        type: 'personal_job',
        id: personalJobToEdit.id,
        label: personalJobToEdit.title,
      };
    }
    if (viewingPpmSchedule) {
      return {
        type: 'ppm',
        id: viewingPpmSchedule.id,
        label: viewingPpmSchedule.regimeName,
      };
    }
    if (viewingStackReactiveJob) {
      return {
        type: 'reactive',
        id: viewingStackReactiveJob.id,
        label: viewingStackReactiveJob.referenceNumber,
      };
    }
    if (viewingCalloutDetail) {
      return {
        type: 'callout',
        id: viewingCalloutDetail.id,
        label: viewingCalloutDetail.referenceNumber,
      };
    }
    if (viewingContractorPassport) {
      return {
        type: 'contractor',
        id: viewingContractorPassport.id,
        label: viewingContractorPassport.companyName,
      };
    }
    if (viewingPassportAsset) {
      return {
        type: 'asset',
        id: viewingPassportAsset.id,
        label: viewingPassportAsset.assetCode,
      };
    }
    return null;
  }, [
    isPurchaseOrderModalOpen,
    editingPurchaseOrder,
    isQuoteEditorOpen,
    editingQuote,
    isPersonalJobModalOpen,
    personalJobToEdit,
    viewingPpmSchedule,
    viewingStackReactiveJob,
    viewingCalloutDetail,
    viewingContractorPassport,
    viewingPassportAsset,
  ]);

  const handleNavigateRelationalEntity = useCallback(
    (type: RelationalEntityType, id: string, label: string) => {
      // Once user starts navigating drawers in-app, never allow initial URL deep-link hydration to overwrite the stack
      deepLinkCompletedRef.current = true;
      const nextEntry: DrawerStackEntry = { type, id, label };
      if (drawerStackCtrl.stack.length === 0) {
        const current = getCurrentOpenDrawerEntry();
        if (current && !(current.type === type && current.id === id)) {
          drawerStackCtrl.openAndPush(current, nextEntry);
        } else {
          drawerStackCtrl.openRoot(nextEntry);
        }
      } else {
        drawerStackCtrl.push(nextEntry);
      }
      applyDrawerEntry(nextEntry);
    },
    [drawerStackCtrl, getCurrentOpenDrawerEntry, applyDrawerEntry]
  );

  const handleDrawerStackBack = useCallback(() => {
    if (drawerStackCtrl.stack.length <= 1) {
      drawerStackCtrl.closeAll();
      clearAllEntityDrawers();
      return;
    }
    const parent = drawerStackCtrl.stack[drawerStackCtrl.stack.length - 2];
    drawerStackCtrl.pop();
    applyDrawerEntry(parent);
  }, [drawerStackCtrl, clearAllEntityDrawers, applyDrawerEntry]);

  const handleDrawerStackJumpTo = useCallback(
    (index: number) => {
      const target = drawerStackCtrl.stack[index];
      if (!target) return;
      drawerStackCtrl.jumpTo(index);
      applyDrawerEntry(target);
    },
    [drawerStackCtrl, applyDrawerEntry]
  );

  const handleDrawerStackCloseAll = useCallback(() => {
    drawerStackCtrl.closeAll();
    clearAllEntityDrawers();
    setEditingAsset(null);
  }, [drawerStackCtrl, clearAllEntityDrawers]);

  // Permits-to-Work & Contractor Sign-In Gate hydration (Demo seeding + per-company Cloud/Local persistence)
  useEffect(() => {
    const cid = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    if (!cid) return;

    if (isDemoMode) {
      setPermitsToWork((prev) => {
        if (prev.length > 0 && prev[0].orgId === cid) return prev;
        const seeded = seedDemoPermitsAndVisits({
          companyId: cid,
          contractors,
          assets,
          reactiveJobs: effectiveReactiveJobs,
          purchaseOrders,
        });
        setContractorSiteVisits(seeded.visits);
        return seeded.permits;
      });
      return;
    }

    const permitsKey = `estates_cafm_ptw_${cid}`;
    const visitsKey = `estates_cafm_site_visits_${cid}`;
    try {
      const cachedP = localStorage.getItem(permitsKey);
      const cachedV = localStorage.getItem(visitsKey);
      if (cachedP) setPermitsToWork(JSON.parse(cachedP));
      if (cachedV) setContractorSiteVisits(JSON.parse(cachedV));
    } catch {
      // Ignore malformed local cache
    }

    if (user && !isDemoMode) {
      let cancelled = false;
      Promise.all([
        fetchPermitsToWorkFromCloud(cid),
        fetchContractorSiteVisitsFromCloud(cid),
      ])
        .then(([cloudPermits, cloudVisits]) => {
          if (cancelled) return;
          if (cloudPermits.length > 0) {
            setPermitsToWork(cloudPermits);
            try {
              localStorage.setItem(permitsKey, JSON.stringify(cloudPermits));
            } catch {}
          }
          if (cloudVisits.length > 0) {
            setContractorSiteVisits(cloudVisits);
            try {
              localStorage.setItem(visitsKey, JSON.stringify(cloudVisits));
            } catch {}
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [isDemoMode, activeCompanyId, user, contractors, assets, effectiveReactiveJobs, purchaseOrders]);

  const handleSavePermitToWork = useCallback(
    async (permit: PermitToWorkRecord, autoFileDoc?: ComplianceDocument) => {
      const cid = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const normalized: PermitToWorkRecord = { ...permit, orgId: cid };
      setPermitsToWork((prev) => {
        const next = [normalized, ...prev.filter((p) => p.id !== normalized.id)];
        if (!isDemoMode) {
          try {
            localStorage.setItem(`estates_cafm_ptw_${cid}`, JSON.stringify(next));
          } catch {}
        }
        return next;
      });

      // Auto-file signed Permit-to-Work record straight into the SFG20 Compliance Document Vault
      if (autoFileDoc) {
        const filedDoc: ComplianceDocument = { ...autoFileDoc, orgId: cid };
        setComplianceDocuments((prev) => [
          filedDoc,
          ...prev.filter((d) => d.id !== filedDoc.id),
        ]);
      }

      if (!isDemoMode && user) {
        try {
          await savePermitToWorkToCloud(normalized, cid);
        } catch (err) {
          console.warn('[PTW] Cloud save deferred to local state:', err);
        }
      }
    },
    [activeCompanyId, isDemoMode, user]
  );

  const handleSaveSiteVisit = useCallback(
    async (visit: ContractorSiteVisitRecord) => {
      const cid = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      const normalized: ContractorSiteVisitRecord = { ...visit, orgId: cid };
      setContractorSiteVisits((prev) => {
        const next = [normalized, ...prev.filter((v) => v.id !== normalized.id)];
        if (!isDemoMode) {
          try {
            localStorage.setItem(`estates_cafm_site_visits_${cid}`, JSON.stringify(next));
          } catch {}
        }
        return next;
      });

      if (!isDemoMode && user) {
        try {
          await saveContractorSiteVisitToCloud(normalized, cid);
        } catch (err) {
          console.warn('[Gate] Cloud visit save deferred to local state:', err);
        }
      }
    },
    [activeCompanyId, isDemoMode, user]
  );

  const handleSignOutSiteVisit = useCallback(
    async (visit: ContractorSiteVisitRecord) => {
      const nowIso = new Date().toISOString();
      const durationMinutes = computeVisitDurationMinutes(visit.signedInAt, nowIso);
      const updated: ContractorSiteVisitRecord = {
        ...visit,
        gateStatus: 'signed_out',
        signedOutAt: nowIso,
        durationMinutes,
        signedOutBy: currentUserDisplayName || 'Estates Reception',
        timeLoggedToJob: Boolean(visit.reactiveJobId || visit.calloutId),
        updatedAt: nowIso,
      };
      await handleSaveSiteVisit(updated);
      // Record verified time-on-site into linked breakdown job notes if present
      if (visit.reactiveJobId) {
        setReactiveJobs((prev) =>
          prev.map((job) =>
            job.id === visit.reactiveJobId
              ? {
                  ...job,
                  notes: [
                    ...(job.notes || []),
                    {
                      id: `note-gate-${Date.now()}`,
                      author: currentUserDisplayName || 'Reception Gate',
                      createdAt: nowIso,
                      text: `Contractor Gate Verified Time: ${visit.contractorName} (${visit.engineerName}) signed in ${visit.signedInAt.slice(11, 16)}, signed out ${nowIso.slice(11, 16)} — Verified ${formatDurationHm(durationMinutes)} on site.`,
                    },
                  ],
                  updatedAt: nowIso,
                }
              : job
          )
        );
      }
    },
    [currentUserDisplayName, handleSaveSiteVisit]
  );

  // Option 1 + Option 2: Live Action Inbox & Quick Create derived summary and handlers
  const actionInboxSummary = useMemo(
    () =>
      buildActionInboxSummary({
        assets,
        ppmRegimes,
        reactiveJobs: effectiveReactiveJobs,
        purchaseOrders,
        contractorSubmissions,
        contractors,
        documents: complianceDocuments,
        inventorySkus,
        notifications: tenantNotifications,
        permits: permitsToWork,
        siteVisits: contractorSiteVisits,
        rbacActor,
      }),
    [
      assets,
      ppmRegimes,
      effectiveReactiveJobs,
      purchaseOrders,
      contractorSubmissions,
      contractors,
      complianceDocuments,
      inventorySkus,
      tenantNotifications,
      permitsToWork,
      contractorSiteVisits,
      rbacActor,
    ]
  );

  const canApprovePoForTriage = Boolean(
    isDemoMode || isAdmin || canManageJobs || rbacPermissions.canApprovePOs
  );

  const handleApprovePoFromTriage = useCallback(
    async (po: PurchaseOrderRecord): Promise<void> => {
      const { validatePoTransition } = await import('./utils/poWorkflow');
      const actor = currentIdentity || currentUserDisplayName || 'Estates Manager';
      const check = validatePoTransition(po, 'approved', actor, {
        approvalThresholdGbp: poApprovalThresholdGbp,
        requireSegregationOfDuties: commercialVisibilitySettings.requireSegregationOfDuties,
        isAdmin: isAdmin || isDemoMode,
      });
      if (!check.allowed) {
        throw new Error(check.reason || 'Approval blocked by governance policy.');
      }
      await handleTransitionPurchaseOrder(po, 'approved');
    },
    [
      commercialVisibilitySettings.requireSegregationOfDuties,
      currentIdentity,
      currentUserDisplayName,
      handleTransitionPurchaseOrder,
      isAdmin,
      isDemoMode,
      poApprovalThresholdGbp,
    ]
  );

  const handleQuickSignOffPpm = useCallback(() => {
    const topPpmItem = actionInboxSummary.items.find(
      (item) => item.kind === 'ppm_overdue' && item.asset
    );
    if (topPpmItem?.asset) {
      handleOpenSinglePpmComplete(
        topPpmItem.asset,
        topPpmItem.ppmRegime?.assignedTo || topPpmItem.asset.assignedTo,
        undefined,
        undefined,
        topPpmItem.ppmRegime
      );
      return;
    }
    setActiveView('ppm-schedule');
  }, [actionInboxSummary.items, handleOpenSinglePpmComplete]);

  const handleMarkActionNotificationRead = useCallback(
    (notificationId: string) => {
      const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
      setTenantNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      void markNotificationRead(notificationId, {
        isDemoMode,
        companyId: effectiveOrgId,
      });
    },
    [activeCompanyId, isDemoMode]
  );

  const handleMarkAllActionNotificationsRead = useCallback(() => {
    const effectiveOrgId = isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId;
    setTenantNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void markAllNotificationsRead({
      isDemoMode,
      companyId: effectiveOrgId,
    });
  }, [activeCompanyId, isDemoMode]);

  // Optional non-breaking URL deep-link hydration (?record=asset:AST-001) — runs at most once on initial load
  useEffect(() => {
    if (deepLinkCompletedRef.current || typeof window === 'undefined') return;
    const parsed = parseDrawerEntryFromSearch(window.location.search);
    if (!parsed) {
      deepLinkCompletedRef.current = true;
      return;
    }
    if (assets.length === 0 && contractors.length === 0 && purchaseOrders.length === 0) return;
    deepLinkCompletedRef.current = true;

    let resolvedLabel = parsed.label;
    if (parsed.type === 'asset') {
      const a = resolveAssetFromFields(assets, parsed.id, parsed.id);
      if (a) resolvedLabel = a.assetCode;
    } else if (parsed.type === 'contractor') {
      const c = resolveContractorFromFields(contractors, parsed.id, parsed.label);
      if (c) resolvedLabel = c.companyName;
    } else if (parsed.type === 'ppm') {
      const p = resolvePpmRegimeById(parsed.id, ppmRegimes, assets, relationalTenantId);
      if (p) resolvedLabel = p.regimeName;
    } else if (parsed.type === 'po') {
      const po = purchaseOrders.find((item) => item.id === parsed.id);
      if (po) resolvedLabel = po.poNumber;
    } else if (parsed.type === 'callout') {
      const c = linkedCallouts.find((item) => item.id === parsed.id);
      if (c) resolvedLabel = c.referenceNumber;
    } else if (parsed.type === 'reactive') {
      const r = effectiveReactiveJobs.find((item) => item.id === parsed.id);
      if (r) resolvedLabel = r.referenceNumber;
    }

    const hydratedEntry: DrawerStackEntry = { ...parsed, label: resolvedLabel };
    drawerStackCtrl.openRoot(hydratedEntry);
    applyDrawerEntry(hydratedEntry);
  }, [
    assets,
    contractors,
    ppmRegimes,
    purchaseOrders,
    linkedCallouts,
    effectiveReactiveJobs,
    relationalTenantId,
    drawerStackCtrl.openRoot,
    applyDrawerEntry,
  ]);

  // Bidirectional Link / Unlink Record mutation handler with audit trail logging
  const handleLinkEntityRelation = useCallback(
    async (payload: EntityLinkActionPayload) => {
      if (!requireAuthOrDemo('link records')) return;
      const { sourceType, sourceId, targetType, targetId } = payload;

      const updateAssetRecord = (updatedAsset: AssetItem) => {
        setAssets((prev) => {
          const next = prev.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
          if (!isDemoMode) saveAssetsToStorage(next);
          return next;
        });
        setViewingPassportAsset((prev) => (prev?.id === updatedAsset.id ? updatedAsset : prev));
        if (!isDemoMode && user) {
          saveAssetToCloud(updatedAsset, currentIdentity).catch((err) =>
            console.error('Cloud save linked asset error:', err)
          );
        }
      };

      const logLinkAudit = (title: string, details: string) => {
        const logged = recordSessionChange('update', title, details, {
          userName: currentIdentity,
          skipPersistence: isDemoMode,
        });
        setSessionChanges((prev) => [logged, ...prev]);
      };

      // Normalize pair operations regardless of link direction
      const pair = [
        { type: sourceType, id: sourceId },
        { type: targetType, id: targetId },
      ];
      const findSide = (t: RelationalEntityType) => pair.find((p) => p.type === t);

      const assetSide = findSide('asset');
      const contractorSide = findSide('contractor');
      const ppmSide = findSide('ppm');
      const calloutSide = findSide('callout');
      const reactiveSide = findSide('reactive');
      const personalJobSide = findSide('personal_job');
      const quoteSide = findSide('quote');
      const costCodeSide = findSide('cost_code');
      const poSide = findSide('po');

      // PO linking to Contractor / Asset / Callout / Reactive / PPM / Personal Job / Cost Code / Quote
      if (poSide) {
        const po = purchaseOrders.find((p) => p.id === poSide.id);
        if (!po) return;
        const updatedPo: PurchaseOrderRecord = { ...po, updatedAt: new Date().toISOString() };
        let detail = '';

        if (contractorSide) {
          const c = contractors.find((x) => x.id === contractorSide.id);
          if (!c) return;
          updatedPo.contractorId = c.id;
          updatedPo.contractorName = c.companyName;
          detail = `Linked contractor ${c.companyName} to ${po.poNumber}`;
        } else if (assetSide) {
          const a = assets.find((x) => x.id === assetSide.id);
          if (!a) return;
          if (!updatedPo.assetId) {
            updatedPo.assetId = a.id;
            updatedPo.assetCode = a.assetCode;
            updatedPo.building = updatedPo.building || a.building;
          } else if (updatedPo.assetId !== a.id) {
            const extra = new Set(updatedPo.additionalAssetIds || []);
            extra.add(a.id);
            updatedPo.additionalAssetIds = Array.from(extra);
          }
          detail = `Linked asset ${a.assetCode} to ${po.poNumber}`;
        } else if (calloutSide) {
          const co = linkedCallouts.find((x) => x.id === calloutSide.id);
          if (!co) return;
          updatedPo.calloutId = co.id;
          updatedPo.calloutRef = co.referenceNumber;
          detail = `Linked call-out ${co.referenceNumber} to ${po.poNumber}`;
        } else if (reactiveSide) {
          const rj = effectiveReactiveJobs.find((x) => x.id === reactiveSide.id);
          if (!rj) return;
          updatedPo.reactiveJobId = rj.id;
          updatedPo.reactiveJobRef = rj.referenceNumber;
          detail = `Linked breakdown ${rj.referenceNumber} to ${po.poNumber}`;
        } else if (ppmSide) {
          const ppm = resolvePpmRegimeById(ppmSide.id, ppmRegimes, assets, relationalTenantId);
          if (!ppm) return;
          updatedPo.ppmRegimeId = ppm.id;
          updatedPo.ppmRegimeName = ppm.regimeName;
          detail = `Linked PPM "${ppm.regimeName}" to ${po.poNumber}`;
        } else if (personalJobSide) {
          const pj = allPersonalJobs.find((x) => x.id === personalJobSide.id);
          if (!pj) return;
          updatedPo.personalJobId = pj.id;
          updatedPo.personalJobTitle = pj.title;
          detail = `Linked in-house job "${pj.title}" to ${po.poNumber}`;
        } else if (costCodeSide) {
          const cc = costCodes.find((x) => x.id === costCodeSide.id);
          if (!cc) return;
          updatedPo.costCodeId = cc.id;
          updatedPo.costCodeLabel = `${cc.code} · ${cc.name}`;
          detail = `Linked cost code ${cc.code} (${cc.name}) to ${po.poNumber}`;
        } else if (quoteSide) {
          const q = quotes.find((x) => x.id === quoteSide.id);
          if (!q) return;
          updatedPo.quoteId = q.id;
          updatedPo.quoteNumber = q.quoteNumber;
          updatedPo.quoteVersion = q.version;
          updatedPo.quotedAmount = q.grossAmount;
          detail = `Linked quote ${q.quoteNumber} to ${po.poNumber}`;
        }

        if (detail) {
          await handleSavePurchaseOrder(updatedPo);
          setEditingPurchaseOrder((prev) => (prev?.id === updatedPo.id ? updatedPo : prev));
          logLinkAudit(`Linked Record: ${po.poNumber}`, detail);
        }
        return;
      }

      // Personal Job (In-House Job) linking to Asset / Callout / Reactive / Contractor / Quote
      if (personalJobSide) {
        const pj = allPersonalJobs.find((x) => x.id === personalJobSide.id);
        if (!pj) return;
        const patch: Partial<PersonalJob> = {};
        let detail = '';

        if (assetSide) {
          const a = assets.find((x) => x.id === assetSide.id);
          if (!a) return;
          patch.linkedAssetId = a.id;
          patch.linkedAssetCode = a.assetCode;
          patch.linkedBuilding = a.building;
          detail = `Linked asset ${a.assetCode} to in-house job "${pj.title}"`;
        } else if (calloutSide) {
          const co = linkedCallouts.find((x) => x.id === calloutSide.id);
          if (!co) return;
          patch.linkedCalloutId = co.id;
          patch.linkedCalloutRef = co.referenceNumber;
          if (co.contractorId) patch.linkedContractorId = co.contractorId;
          if (co.contractorName) patch.linkedContractorName = co.contractorName;
          detail = `Linked call-out ${co.referenceNumber} to in-house job "${pj.title}"`;
        } else if (reactiveSide) {
          const rj = effectiveReactiveJobs.find((x) => x.id === reactiveSide.id);
          if (!rj) return;
          patch.linkedReactiveJobId = rj.id;
          patch.linkedReactiveJobRef = rj.referenceNumber;
          detail = `Linked breakdown ${rj.referenceNumber} to in-house job "${pj.title}"`;
        } else if (contractorSide) {
          const c = contractors.find((x) => x.id === contractorSide.id);
          if (!c) return;
          patch.linkedContractorId = c.id;
          patch.linkedContractorName = c.companyName;
          detail = `Linked contractor ${c.companyName} to in-house job "${pj.title}"`;
        } else if (quoteSide) {
          const q = quotes.find((x) => x.id === quoteSide.id);
          if (!q) return;
          patch.linkedQuoteId = q.id;
          detail = `Linked quote ${q.quoteNumber} to in-house job "${pj.title}"`;
        }

        if (detail) {
          patchPersonalJobLinks(pj.id, patch);
          logLinkAudit(`Linked Record: ${pj.title}`, detail);
        }
        return;
      }

      // Call-Out linking to Asset / Contractor / PPM
      if (calloutSide) {
        const co = linkedCallouts.find((x) => x.id === calloutSide.id);
        if (!co) return;
        const updatedCo: CalloutRecord = { ...co, updatedAt: new Date().toISOString(), updatedBy: currentIdentity };
        let detail = '';

        if (assetSide) {
          const a = assets.find((x) => x.id === assetSide.id);
          if (!a) return;
          updatedCo.assetId = a.id;
          updatedCo.assetCode = a.assetCode;
          updatedCo.assetDescription = a.assetDescription;
          updatedCo.building = a.building;
          updatedCo.location = a.location;
          detail = `Linked asset ${a.assetCode} to ${co.referenceNumber}`;
        } else if (contractorSide) {
          const c = contractors.find((x) => x.id === contractorSide.id);
          if (!c) return;
          updatedCo.assignmentType = 'contractor';
          updatedCo.contractorId = c.id;
          updatedCo.contractorName = c.companyName;
          updatedCo.contractorPhone = c.emergencyPhone || c.officePhone;
          updatedCo.tradeCategory = c.tradeCategory;
          detail = `Linked contractor ${c.companyName} to ${co.referenceNumber}`;
        } else if (ppmSide) {
          const ppm = resolvePpmRegimeById(ppmSide.id, ppmRegimes, assets, relationalTenantId);
          if (!ppm) return;
          updatedCo.ppmRegimeId = ppm.id;
          updatedCo.ppmRegimeName = ppm.regimeName;
          detail = `Linked source PPM "${ppm.regimeName}" to ${co.referenceNumber}`;
        }

        if (detail) {
          handleSaveCallout(updatedCo);
          setViewingCalloutDetail((prev) => (prev?.id === updatedCo.id ? updatedCo : prev));
          logLinkAudit(`Linked Record: ${co.referenceNumber}`, detail);
        }
        return;
      }

      // Reactive Job linking to Asset / Contractor / PPM
      if (reactiveSide) {
        const rj = effectiveReactiveJobs.find((x) => x.id === reactiveSide.id);
        if (!rj) return;
        const updatedRj: ReactiveBreakdownJob = {
          ...rj,
          updatedAt: new Date().toISOString(),
          updatedBy: currentIdentity,
        };
        let detail = '';

        if (assetSide) {
          const a = assets.find((x) => x.id === assetSide.id);
          if (!a) return;
          updatedRj.assetId = a.id;
          updatedRj.assetCode = a.assetCode;
          updatedRj.assetDescription = a.assetDescription;
          detail = `Linked asset ${a.assetCode} to ${rj.referenceNumber}`;
        } else if (contractorSide) {
          const c = contractors.find((x) => x.id === contractorSide.id);
          if (!c) return;
          updatedRj.contractorId = c.id;
          updatedRj.contractorName = c.companyName;
          detail = `Linked contractor ${c.companyName} to ${rj.referenceNumber}`;
        } else if (ppmSide) {
          const ppm = resolvePpmRegimeById(ppmSide.id, ppmRegimes, assets, relationalTenantId);
          if (!ppm) return;
          updatedRj.ppmRegimeId = ppm.id;
          updatedRj.ppmRegimeName = ppm.regimeName;
          detail = `Linked source PPM "${ppm.regimeName}" to ${rj.referenceNumber}`;
        }

        if (detail) {
          setReactiveJobs((prev) =>
            prev.some((x) => x.id === updatedRj.id)
              ? prev.map((x) => (x.id === updatedRj.id ? updatedRj : x))
              : [updatedRj, ...prev]
          );
          setViewingStackReactiveJob((prev) => (prev?.id === updatedRj.id ? updatedRj : prev));
          logLinkAudit(`Linked Record: ${rj.referenceNumber}`, detail);
        }
        return;
      }

      // PPM Schedule linking to Contractor
      if (ppmSide && contractorSide) {
        const ppm = ppmRegimes.find((r) => r.id === ppmSide.id);
        const c = contractors.find((x) => x.id === contractorSide.id);
        if (!ppm || !c) return;
        const updatedPpm: AssetPpmRegime = {
          ...ppm,
          contractorId: c.id,
          assignedTo: c.companyName,
          updatedAt: new Date().toISOString(),
        };
        await handleSavePpmRegime(updatedPpm);
        setViewingPpmSchedule((prev) => (prev?.id === updatedPpm.id ? updatedPpm : prev));
        logLinkAudit(`Linked Contractor to PPM`, `Assigned ${c.companyName} to "${ppm.regimeName}"`);
        return;
      }

      // Asset linking to Contractor
      if (assetSide && contractorSide) {
        const a = assets.find((x) => x.id === assetSide.id);
        const c = contractors.find((x) => x.id === contractorSide.id);
        if (!a || !c) return;
        const updatedAsset: AssetItem = {
          ...a,
          contractorId: c.id,
          assignedTo: c.companyName,
          updatedAt: new Date().toISOString(),
        };
        updateAssetRecord(updatedAsset);
        logLinkAudit(
          `Linked Contractor to Asset: ${a.assetCode}`,
          `Assigned ${c.companyName} (${c.id}) to ${a.assetCode}`
        );
      }
    },
    [
      requireAuthOrDemo,
      isDemoMode,
      user,
      currentIdentity,
      assets,
      contractors,
      ppmRegimes,
      linkedCallouts,
      effectiveReactiveJobs,
      allPersonalJobs,
      quotes,
      costCodes,
      purchaseOrders,
      relationalTenantId,
      handleSavePurchaseOrder,
      patchPersonalJobLinks,
      handleSaveCallout,
      handleSavePpmRegime,
    ]
  );

  const handleUnlinkEntityRelation = useCallback(
    async (payload: EntityLinkActionPayload) => {
      if (!requireAuthOrDemo('unlink records')) return;
      const { sourceType, sourceId, targetType, targetId } = payload;

      const pair = [
        { type: sourceType, id: sourceId },
        { type: targetType, id: targetId },
      ];
      const findSide = (t: RelationalEntityType) => pair.find((p) => p.type === t);

      const assetSide = findSide('asset');
      const contractorSide = findSide('contractor');
      const ppmSide = findSide('ppm');
      const calloutSide = findSide('callout');
      const reactiveSide = findSide('reactive');
      const poSide = findSide('po');

      const logUnlinkAudit = (title: string, details: string) => {
        const logged = recordSessionChange('update', title, details, {
          userName: currentIdentity,
          skipPersistence: isDemoMode,
        });
        setSessionChanges((prev) => [logged, ...prev]);
      };

      if (poSide) {
        const po = purchaseOrders.find((p) => p.id === poSide.id);
        if (!po) return;
        const updatedPo: PurchaseOrderRecord = { ...po, updatedAt: new Date().toISOString() };
        let detail = '';

        if (assetSide) {
          if (updatedPo.assetId === assetSide.id) {
            updatedPo.assetId = undefined;
            updatedPo.assetCode = undefined;
          } else if (Array.isArray(updatedPo.additionalAssetIds)) {
            updatedPo.additionalAssetIds = updatedPo.additionalAssetIds.filter(
              (id) => id !== assetSide.id
            );
          }
          detail = `Unlinked asset from ${po.poNumber}`;
        } else if (calloutSide) {
          updatedPo.calloutId = undefined;
          updatedPo.calloutRef = undefined;
          detail = `Unlinked call-out from ${po.poNumber}`;
        } else if (reactiveSide) {
          updatedPo.reactiveJobId = undefined;
          updatedPo.reactiveJobRef = undefined;
          detail = `Unlinked breakdown from ${po.poNumber}`;
        } else if (ppmSide) {
          updatedPo.ppmRegimeId = undefined;
          updatedPo.ppmRegimeName = undefined;
          detail = `Unlinked PPM schedule from ${po.poNumber}`;
        } else if (contractorSide) {
          updatedPo.contractorId = undefined;
          detail = `Cleared contractor link on ${po.poNumber}`;
        }

        if (detail) {
          await handleSavePurchaseOrder(updatedPo);
          setEditingPurchaseOrder((prev) => (prev?.id === updatedPo.id ? updatedPo : prev));
          logUnlinkAudit(`Unlinked Record: ${po.poNumber}`, detail);
        }
        return;
      }

      if (calloutSide) {
        const co = linkedCallouts.find((x) => x.id === calloutSide.id);
        if (!co) return;
        const updatedCo: CalloutRecord = { ...co, updatedAt: new Date().toISOString(), updatedBy: currentIdentity };
        let detail = '';
        if (ppmSide) {
          updatedCo.ppmRegimeId = undefined;
          updatedCo.ppmRegimeName = undefined;
          detail = `Unlinked source PPM from ${co.referenceNumber}`;
        } else if (assetSide) {
          updatedCo.assetId = '';
          updatedCo.assetCode = 'SITE-GEN';
          detail = `Unlinked asset from ${co.referenceNumber}`;
        }
        if (detail) {
          handleSaveCallout(updatedCo);
          setViewingCalloutDetail((prev) => (prev?.id === updatedCo.id ? updatedCo : prev));
          logUnlinkAudit(`Unlinked Record: ${co.referenceNumber}`, detail);
        }
        return;
      }

      if (ppmSide && contractorSide) {
        const ppm = ppmRegimes.find((r) => r.id === ppmSide.id);
        if (!ppm) return;
        const updatedPpm: AssetPpmRegime = {
          ...ppm,
          contractorId: undefined,
          assignedTo: 'Unassigned',
          updatedAt: new Date().toISOString(),
        };
        await handleSavePpmRegime(updatedPpm);
        setViewingPpmSchedule((prev) => (prev?.id === updatedPpm.id ? updatedPpm : prev));
        logUnlinkAudit(`Unlinked Contractor from PPM`, `Cleared contractor assignment on "${ppm.regimeName}"`);
        return;
      }

      if (assetSide && contractorSide) {
        const a = assets.find((x) => x.id === assetSide.id);
        if (!a) return;
        const updatedAsset: AssetItem = {
          ...a,
          contractorId: undefined,
          assignedTo: 'Unassigned',
          updatedAt: new Date().toISOString(),
        };
        setAssets((prev) => {
          const next = prev.map((x) => (x.id === updatedAsset.id ? updatedAsset : x));
          if (!isDemoMode) saveAssetsToStorage(next);
          return next;
        });
        setViewingPassportAsset((prev) => (prev?.id === updatedAsset.id ? updatedAsset : prev));
        if (!isDemoMode && user) {
          saveAssetToCloud(updatedAsset, currentIdentity).catch(() => {});
        }
        logUnlinkAudit(
          `Unlinked Contractor from Asset: ${a.assetCode}`,
          `Cleared contractor assignment on ${a.assetCode}`
        );
      }
    },
    [
      requireAuthOrDemo,
      isDemoMode,
      user,
      currentIdentity,
      assets,
      ppmRegimes,
      linkedCallouts,
      purchaseOrders,
      handleSavePurchaseOrder,
      handleSaveCallout,
      handleSavePpmRegime,
    ]
  );

  const handleOpenAssetPassport = useCallback(
    (
      asset: AssetItem,
      tab: 'overview' | 'ppm' | 'compliance' | 'documents' | 'costing' | 'ownership' | 'logs' = 'overview'
    ) => {
      drawerStackCtrl.openRoot({
        type: 'asset',
        id: asset.id,
        label: asset.assetCode,
        initialTab: tab,
      });
      setPassportInitialTab(tab);
      setPassportHighlightCalloutId(null);
      setPassportHighlightReactiveJobId(null);
      setViewingPassportAsset(asset);
    },
    [drawerStackCtrl]
  );

  const handleOpenCloneAssets = useCallback((batch: AssetItem[]) => {
    setAssetsToClone(batch);
  }, []);

  const handleOpenCalloutDetail = useCallback(
    (callout: CalloutRecord) => {
      drawerStackCtrl.openRoot({
        type: 'callout',
        id: callout.id,
        label: callout.referenceNumber,
      });
      setViewingCalloutDetail(callout);
    },
    [drawerStackCtrl]
  );

  const handleOpenContractorPassport = useCallback(
    (contractor: ContractorSupplier) => {
      drawerStackCtrl.openRoot({
        type: 'contractor',
        id: contractor.id,
        label: contractor.companyName,
      });
      setViewingContractorPassport(contractor);
    },
    [drawerStackCtrl]
  );

  const handleOpenContractorByName = useCallback(
    (contractorName: string, contractorId?: string) => {
      const matched = resolveContractorFromFields(contractors, contractorId, contractorName);
      if (matched) {
        handleOpenContractorPassport(matched);
      }
    },
    [contractors, handleOpenContractorPassport]
  );

  const handleOpenNewContractorModal = useCallback(() => {
    setContractorToEdit(null);
    setIsContractorModalOpen(true);
  }, []);

  const handleEditContractorFromView = useCallback((contractor: ContractorSupplier) => {
    setContractorToEdit(contractor);
    setIsContractorModalOpen(true);
  }, []);

  const handleDeleteContractorFromView = useCallback((contractor: ContractorSupplier) => {
    setDeletingContractor(contractor);
  }, []);

  const handleOpenEmergencyDirectory = useCallback(() => setIsEmergencyDirectoryOpen(true), []);

  const handleFilterSFGFromSummary = useCallback((tier: SFG20Tier | '') => {
    setFilters((prev) => ({ ...prev, sfg20Tier: tier }));
    setActiveView('table');
  }, []);

  const handleFilterGroupFromSummary = useCallback((group: FilterState['assetGroupFilter']) => {
    setFilters((prev) => ({ ...prev, assetGroupFilter: group }));
    setActiveView('table');
  }, []);

  const handleFilterDueFromSummary = useCallback((due: FilterState['ppmDueStatus']) => {
    setFilters((prev) => ({ ...prev, ppmDueStatus: due }));
    setActiveView('table');
  }, []);

  const handleFilterBuildingFromSummary = useCallback((building: string) => {
    setFilters((prev) => ({ ...prev, building }));
    setActiveView('table');
  }, []);

  const handleFilterBSRIAFromSummary = useCallback((bsriaRisk: BSRIARisk | '') => {
    setFilters((prev) => ({ ...prev, bsriaRisk }));
    setActiveView('table');
  }, []);

  const handleFilterBuildingAndRiskFromSummary = useCallback((building: string, bsriaRisk: BSRIARisk) => {
    setFilters((prev) => ({ ...prev, building, bsriaRisk }));
    setActiveView('table');
  }, []);

  const handleNavigateToRegister = useCallback(() => setActiveView('table'), []);

  const handleFilterSystemFromHome = useCallback((system: string) => {
    setFilters((prev) => ({ ...prev, assetSystem: system }));
    setActiveView('table');
  }, []);

  const handleOpenOccupantPortalFromHeader = useCallback((_mode?: 'report' | 'track') => {
    setCalloutInitialQrAssetId(null);
    setCalloutInitialSubTab('qr-studio');
    setActiveView('reactive');
  }, []);

  const handleOpenDockedAiHelpdesk = useCallback(() => {
    setFloatingHelpdeskSignal({ nonce: Date.now() });
  }, []);

  const sidebarExpiringDocsCount = useMemo(
    () =>
      actionInboxSummary.items.filter((i) => i.kind === 'expiring_document').length,
    [actionInboxSummary.items]
  );

  const handleSidebarSubTarget = useCallback(
    (parentId: import('./utils/navigationLayout').NavSectionId, sub: SidebarSubItem) => {
      setActiveSidebarSubItemId(sub.id);
      const target = sub.target;
      if (target.kind === 'connected-hub') {
        setConnectedHubInitialTab(target.tab);
        handleHeaderSetActiveView('connected-hub');
        return;
      }
      if (target.kind === 'assets') {
        if (target.action === 'all') {
          handleHeaderSetActiveView('table');
        } else if (target.action === 'asset-360') {
          const firstAsset = scopedAssetsForRole[0] || assets[0];
          if (firstAsset) {
            handleOpenAsset360(firstAsset);
          } else {
            handleHeaderSetActiveView('table');
          }
        } else if (target.action === 'qr-stickers') {
          handleOpenQRStickerSheet();
        }
        return;
      }
      if (target.kind === 'ppm') {
        setPpmInitialViewMode(target.viewMode);
        handleHeaderSetActiveView('ppm-schedule');
        return;
      }
      if (target.kind === 'reactive') {
        if (target.subTab === 'qr-page') {
          setCalloutInitialQrAssetId(null);
          setCalloutInitialSubTab('qr-studio');
        } else {
          setCalloutInitialSubTab('log');
          setReactiveSidebarSubTab(target.subTab);
        }
        handleHeaderSetActiveView('reactive');
        return;
      }
      if (target.kind === 'contractors') {
        if (target.action === 'directory') {
          setContractorsSubTab('directory');
          handleHeaderSetActiveView('contractors');
        } else if (target.action === 'ptw-gate') {
          setContractorsSubTab('ptw-gate');
          handleHeaderSetActiveView('contractors');
        } else if (target.action === 'attendance-ledger') {
          setAttendanceLedgerContractorFilter('all');
          setContractorsSubTab('attendance-ledger');
          handleHeaderSetActiveView('contractors');
        } else if (target.action === 'magic-inbox') {
          setIsContractorReviewQueueOpen(true);
        } else if (target.action === 'emergency') {
          handleOpenEmergencyDirectory();
        }
        return;
      }
      if (target.kind === 'job-costing') {
        setJobCostingInitialTab(target.tab);
        handleHeaderSetActiveView('job-costing');
        return;
      }
      if (target.kind === 'risk') {
        setRiskSubTab(target.tab);
        handleHeaderSetActiveView('risk-intelligence');
        return;
      }
      handleHeaderSetActiveView(parentId);
    },
    [
      assets,
      scopedAssetsForRole,
      handleHeaderSetActiveView,
      handleOpenAsset360,
      handleOpenQRStickerSheet,
      handleOpenEmergencyDirectory,
    ]
  );

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-800 dark:text-slate-100 antialiased">
        <div className="flex flex-col items-center gap-5">
          <div className="bg-white rounded-2xl px-6 py-4 shadow-md border border-slate-200 dark:border-slate-700">
            <img
              src={BRAND_LOGO_FULL_SRC}
              alt={`${BRAND_NAME} — ${BRAND_TAGLINE}`}
              className="h-20 sm:h-24 w-auto object-contain"
            />
          </div>
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <span className="w-4 h-4 border-2 border-blue-200 dark:border-blue-900 border-t-blue-700 dark:border-t-blue-400 rounded-full animate-spin" />
            <span>Verifying {BRAND_NAME} session...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user && !isDemoMode) {
    if (preAuthView === 'landing' && !accessRevokedMessage) {
      return (
        <Suspense fallback={<FullPageLoadingFallback />}>
          <EstatesLandingPage
            onLaunchGuidedTour={(initialView) => handleEnterDemoMode(initialView)}
            onOpenSignIn={() => {
              setPreAuthView('login');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'auto' });
              }
            }}
            onOpenRequestAccess={() => setIsOnboardingWizardOpen(true)}
            onOpenOnboardingWizard={() => setIsOnboardingWizardOpen(true)}
            isDarkMode={isDark}
            onToggleTheme={() => setTheme(isDark ? 'light' : 'dark')}
            demoBundle={liveDemoBundle ?? undefined}
            demoPreviewCounts={liveDemoPreviewCounts ?? undefined}
          />
          {isRequestAccessOpen && (
            <Suspense fallback={null}>
              <RequestAccessModal
                isOpen={isRequestAccessOpen}
                onClose={() => setIsRequestAccessOpen(false)}
              />
            </Suspense>
          )}
          {isOnboardingWizardOpen && (
            <Suspense fallback={null}>
              <CompanyOnboardingWizardModal
                isOpen={isOnboardingWizardOpen}
                onClose={() => setIsOnboardingWizardOpen(false)}
                onOpenInquiryFallback={() => setIsRequestAccessOpen(true)}
              />
            </Suspense>
          )}
          {onboardingReturn && (
            <Suspense fallback={null}>
              <OnboardingWelcomeModal
                isOpen={Boolean(onboardingReturn)}
                status={onboardingReturn.status}
                signupId={onboardingReturn.signupId}
                sessionId={onboardingReturn.sessionId}
                onClose={() => setOnboardingReturn(null)}
                onRetryOnboarding={() => setIsOnboardingWizardOpen(true)}
                onEnterWorkspaceSignIn={(companyCode, adminUsername) => {
                  setOnboardingReturn(null);
                  setSignInPrefill({ companyCode, username: adminUsername });
                  setPreAuthView('login');
                  if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  }
                }}
              />
            </Suspense>
          )}
        </Suspense>
      );
    }

    return (
      <Suspense fallback={<FullPageLoadingFallback />}>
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
          prefillCompanyCode={signInPrefill?.companyCode}
          prefillUsername={signInPrefill?.username}
          onEnterDemoMode={() => handleEnterDemoMode('home')}
          onBackToOverview={() => {
            setAccessRevokedMessage(null);
            setSignInPrefill(null);
            setPreAuthView('landing');
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'auto' });
            }
          }}
          demoPreviewCounts={liveDemoPreviewCounts ?? undefined}
          activeBranding={resolvedCompanyBranding}
        />
        {onboardingReturn && (
          <Suspense fallback={null}>
            <OnboardingWelcomeModal
              isOpen={Boolean(onboardingReturn)}
              status={onboardingReturn.status}
              signupId={onboardingReturn.signupId}
              sessionId={onboardingReturn.sessionId}
              onClose={() => setOnboardingReturn(null)}
              onRetryOnboarding={() => {
                setPreAuthView('landing');
                setIsOnboardingWizardOpen(true);
              }}
              onEnterWorkspaceSignIn={(companyCode, adminUsername) => {
                setOnboardingReturn(null);
                setSignInPrefill({ companyCode, username: adminUsername });
              }}
            />
          </Suspense>
        )}
      </Suspense>
    );
  }

  return (
    <EntityPeekProvider
      dataset={relationalDataset}
      canViewCommercial={Boolean(
        isDemoMode
          ? rbacActor.baseRole === 'admin' || rbacActor.canApprovePOs || rbacActor.isReadOnlyClientApprover
          : rbacPermissions.canManageContractorsAndCommercial ||
              rbacPermissions.canApprovePOs ||
              rbacPermissions.canViewReadOnlyClientCommercial
      )}
      onNavigateEntity={handleNavigateRelationalEntity}
    >
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-slate-950 text-[#111827] dark:text-slate-100 flex flex-col antialiased transition-colors duration-150">
      {/* Unified Slim 36px Demo Sandbox + 3-Tier RBAC Role Preview Ribbon */}
      {isDemoMode && (
        <Suspense fallback={null}>
          <DemoShowcaseBanner
            currentTourStepIndex={demoTourStepIndex}
            totalTourSteps={DEMO_TOUR_STEPS.length}
            isTourOpen={isDemoTourOpen}
            onToggleTour={handleToggleGuidedTour}
            onResetDemo={handleResetDemoSandbox}
            onOpenRequestAccess={() => setIsOnboardingWizardOpen(true)}
            onExitDemo={handleExitDemoMode}
            demoRbacPreview={demoRbacPreview}
            onSwitchDemoRbac={(mode) => {
              setDemoRbacPreview(mode);
              const targetView: AppViewId =
                mode === 'admin'
                  ? 'home'
                  : mode === 'engineer'
                  ? 'engineer-workspace'
                  : 'standard-portal';
              setActiveView(targetView);
              setRbacRedirectNotice(null);
            }}
            demoAllowSelfAssign={demoAllowSelfAssign}
            onToggleEngineerSelfAssign={(next) => void handleToggleEngineerSelfAssign(next)}
          />
        </Suspense>
      )}

      {/* Route Guard Redirect Notice */}
      {rbacRedirectNotice && (
        <div
          id="rbac-redirect-notice"
          role="status"
          aria-live="polite"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs"
        >
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
              <span className="font-medium">{rbacRedirectNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setRbacRedirectNotice(null)}
              className="text-amber-800 hover:text-amber-950 p-0.5 rounded cursor-pointer"
              aria-label="Dismiss redirect notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Unified Light Executive Workspace Shell: Expandable Left Sidebar + Right Main Column */}
      <div className="flex-1 flex min-w-0">
        {!(rbacActor.baseRole === 'standard_user' && activeView === 'standard-portal') && (
          <SidebarNav
            activeView={activeView === 'standard-portal' ? 'home' : activeView}
            activeSubItemId={activeSidebarSubItemId}
            onSelectView={(view) => {
              setActiveSidebarSubItemId(null);
              handleHeaderSetActiveView(view);
            }}
            onSelectSubTarget={handleSidebarSubTarget}
            navigationLayout={navigationLayout}
            isAdmin={isAdmin}
            isSuperAdmin={Boolean(!isDemoMode && user && isSuperAdmin)}
            isRealSuperAdmin={isRealSuperAdmin}
            isDemoMode={isDemoMode}
            rbacActor={rbacActor}
            openReactiveCount={openReactiveCount}
            activeCalloutsCount={activeCalloutsCount}
            overdueAndSoonCount={summaryStats.overduePPMs + summaryStats.dueSoonPPMs}
            expiringDocsCount={sidebarExpiringDocsCount}
            personalJobsOpenCount={personalJobsOpenCount}
            activeCompany={activeCompany}
            resolvedBranding={resolvedCompanyBranding}
            companies={headerCompanies}
            onSwitchCompany={handleHeaderSwitchCompany}
            onReturnToSuperAdminDashboard={
              isRealSuperAdmin && !isDemoMode ? handleExitCompanyToSuperAdminDashboard : undefined
            }
            onSelectSuperAdminModule={
              isRealSuperAdmin && !isDemoMode
                ? (mod) => {
                    setImpersonatedMember(null);
                    setSuperAdminModule(mod);
                    setActiveView('companies');
                  }
                : undefined
            }
            cloudSyncStatus={cloudSyncStatus}
            onOpenCloudSync={handleOpenCloudSyncModal}
            onOpenAiHelpdesk={handleOpenDockedAiHelpdesk}
            onOpenEngineerMobile={() =>
              rbacActor.baseRole === 'engineer'
                ? setActiveView('engineer-workspace')
                : setIsEngineerMobileOpen(true)
            }
            highlightedTourView={highlightedTourView}
            isMobileOpen={isMobileSidebarOpen}
            onCloseMobile={() => setIsMobileSidebarOpen(false)}
          />
        )}

        <div className="flex-1 min-w-0 flex flex-col">
      {/* Single-Row 56px Top Utility Bar (Omitted completely for Standard User zero-training self-service portal) */}
      {!(rbacActor.baseRole === 'standard_user' && activeView === 'standard-portal') && (
      <Header
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        onOpenAiHelpdesk={handleOpenDockedAiHelpdesk}
        resolvedBranding={resolvedCompanyBranding}
        onOpenNewAsset={handleOpenNewAssetModal}
        onOpenUpload={handleOpenUploadModal}
        onOpenPpmScheduleImport={handleOpenPpmScheduleImportModal}
        onOpenContractorImport={handleOpenContractorImportModal}
        onExport={handleExport}
        onExportCsv={handleExportCsv}
        onExportPdf={handleExportPdf}
        onOpenBoardPack={canAccessBoardPack && rbacActor.baseRole === 'admin' ? handleOpenBoardPack : undefined}
        onExportPpmSchedule={handleExportPpmSchedule}
        onExportStatutoryPack={() => handleExportCompliancePack('statutory', 'xlsx')}
        onExportOverduePack={() => handleExportCompliancePack('overdue-30d', 'xlsx')}
        onExportContractors={handleExportContractors}
        onExportCallouts={handleExportCallouts}
        onDownloadAssetTemplate={handleDownloadAssetTemplate}
        onOpenDataHub={handleOpenDataHub}
        onOpenQRStickerSheet={handleOpenQRStickerSheet}
        onReset={handleOpenReset}
        onOpenFrameworkGuide={handleOpenFrameworkGuideModal}
        onOpenUserGuide={handleOpenUserGuideModal}
        onOpenGuidedTour={handleToggleGuidedTour}
        isGuidedTourOpen={isDemoTourOpen}
        onOpenBatchEdit={handleOpenBatchEditModal}
        onCloneSelected={handleCloneSelectedAssets}
        onCompleteSelectedPpms={handleCompleteHeaderSelectedPpms}
        selectedCount={selectedIds.length}
        activeView={activeView === 'standard-portal' ? 'home' : activeView}
        setActiveView={handleHeaderSetActiveView}
        navigationLayout={navigationLayout}
        lastSaved={lastSaved}
        saveStatus={saveStatus}
        currentMonthPpmCount={currentMonthPpmCount}
        contractorsCount={contractors.length}
        documentVaultCount={scopedDocumentsForRole.length}
        purchaseOrdersCount={scopedPurchaseOrdersForRole.length}
        calloutsCount={linkedCallouts.length}
        statutoryAssetsCount={summaryStats.statutoryAssets}
        overdueAndSoonCount={summaryStats.overduePPMs + summaryStats.dueSoonPPMs}
        filteredAssetsCount={filteredAssets.length}
        totalAssetsCount={scopedAssetsForRole.length}
        activeCalloutsCount={activeCalloutsCount}
        openReactiveCount={openReactiveCount}
        personalJobsOpenCount={personalJobsOpenCount}
        isAdmin={isAdmin}
        isSuperAdmin={Boolean(!isDemoMode && user && isSuperAdmin)}
        isRealSuperAdmin={isRealSuperAdmin}
        impersonatedMember={activeImpersonatedMember}
        teamMembers={teamMembers}
        currentUserDisplayName={currentUserDisplayName}
        onImpersonateUser={isRealSuperAdmin ? handleStartImpersonation : undefined}
        onExitImpersonation={isRealSuperAdmin ? handleExitImpersonation : undefined}
        userRoleLabel={userRoleLabel}
        teamMembersCount={teamMembers.length}
        activeCompany={activeCompany}
        companies={headerCompanies}
        onSwitchCompany={handleHeaderSwitchCompany}
        onReturnToSuperAdminDashboard={
          isRealSuperAdmin && !isDemoMode ? handleExitCompanyToSuperAdminDashboard : undefined
        }
        superAdminModule={superAdminModule}
        onSelectSuperAdminModule={
          isRealSuperAdmin && !isDemoMode
            ? (mod) => {
                setImpersonatedMember(null);
                setSuperAdminModule(mod);
                setActiveView('companies');
              }
            : undefined
        }
        user={isDemoMode ? null : user}
        cloudSyncStatus={cloudSyncStatus}
        onOpenCloudSync={handleOpenCloudSyncModal}
        onSignIn={handleHeaderSignIn}
        onSignOut={handleSignOutUser}
        changeCount={Math.max(sessionChanges.length, cloudChangeLogsCount)}
        theme={theme}
        onThemeChange={setTheme}
        onRetryCloudSync={handleRetryCloudSync}
        isDemoMode={isDemoMode}
        onExitDemo={handleExitDemoMode}
        highlightedTourView={highlightedTourView}
        onOpenOccupantPortal={handleOpenOccupantPortalFromHeader}
        onOpenEngineerMobile={() =>
          rbacActor.baseRole === 'engineer'
            ? setActiveView('engineer-workspace')
            : setIsEngineerMobileOpen(true)
        }
        onOpenNewReactiveFault={() => {
          setPreselectedAssetIdForCallout(undefined);
          setNewJobDefaultType('in_house');
          setNewJobInitialContext(null);
          setIsNewCalloutOpen(true);
        }}
        onOpenNewCallout={() => {
          setPreselectedAssetIdForCallout(undefined);
          setNewJobDefaultType('contractor');
          setNewJobInitialContext(null);
          setIsNewCalloutOpen(true);
        }}
        onOpenNewPurchaseOrder={
          rbacActor.baseRole === 'admin' || canApprovePoForTriage
            ? () => handleOpenCreatePo()
            : undefined
        }
        onOpenQuickSignOffPpm={
          rbacActor.baseRole !== 'standard_user' ? handleQuickSignOffPpm : undefined
        }
        onOpenQuickUploadCert={
          rbacActor.baseRole !== 'standard_user'
            ? () => handleHeaderSetActiveView('document-vault')
            : undefined
        }
        actionInboxCount={actionInboxSummary.badgeCount}
        onOpenActionInbox={
          rbacActor.baseRole !== 'standard_user' || rbacActor.isReadOnlyClientApprover
            ? () => setIsActionInboxOpen(true)
            : undefined
        }
        onOpenNewPersonalJob={() => handleOpenNewPersonalJob('aware')}
        onOpenEmergencyDirectory={handleOpenEmergencyDirectory}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        rbacActor={rbacActor}
      />
      )}

      {/* Persistent High-Contrast Impersonation Safety Banner */}
      {isRealSuperAdmin && !isDemoMode && activeView !== 'companies' && (
        <div
          id="superadmin-company-workspace-banner"
          role="status"
          aria-live="polite"
          className="bg-amber-400 dark:bg-amber-500 text-slate-950 border-b border-amber-500 dark:border-amber-600 shadow-xs"
        >
          <div className="max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-slate-950 text-amber-400 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 text-xs leading-snug flex flex-wrap items-center gap-1.5">
                <span className="font-black tracking-tight uppercase">
                  IMPERSONATING: {activeCompany?.name || activeCompanyDisplayName} — Read/Write Mode
                </span>
                {activeCompany?.code && (
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-950/15 text-slate-950 border border-slate-950/20">
                    {activeCompany.code}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {companies.length > 1 && (
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span className="sr-only">Switch tenant workspace</span>
                  <select
                    id="superadmin-banner-company-select"
                    value={activeCompanyId}
                    onChange={(e) => handleSwitchCompany(e.target.value, true)}
                    className="h-7 px-2 text-xs font-semibold bg-white text-slate-900 border border-amber-600/40 rounded-md focus:outline-none cursor-pointer max-w-[200px]"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {activeView !== 'changelog' && (
                <button
                  type="button"
                  onClick={() => setActiveView('changelog')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-950 bg-amber-300/80 hover:bg-amber-200 border border-amber-600/40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <History className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Change Log</span>
                </button>
              )}

              <button
                id="exit-company-to-superadmin-btn"
                type="button"
                onClick={handleExitCompanyToSuperAdminDashboard}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white bg-slate-950 hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Exit Impersonation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Read-Only Maintenance Mode Banner */}
      {!isDemoMode && user && platformGlobalSettings.maintenanceMode && (
        <div
          id="platform-maintenance-mode-banner"
          role="alert"
          className="bg-rose-700 text-white border-b border-rose-800"
        >
          <div className="max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-8 py-2 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
              <span className="font-bold uppercase tracking-wider shrink-0">
                Read-Only Maintenance Mode:
              </span>
              <span className="truncate">{platformGlobalSettings.maintenanceMessage}</span>
            </div>
            {isRealSuperAdmin && (
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-rose-900/80 shrink-0">
                Super Admin Active
              </span>
            )}
          </div>
        </div>
      )}

      {/* Targeted System Broadcast Banners */}
      {!isDemoMode &&
        user &&
        filterActiveBroadcastsForContext(platformBroadcasts, {
          companyId: activeCompanyId,
          isCompanyAdmin: isAdmin,
        })
          .filter((b) => !dismissedBroadcastIds.includes(b.id))
          .map((banner) => (
            <div
              key={banner.id}
              role="status"
              className={`border-b ${
                banner.severity === 'critical'
                  ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800 text-rose-950 dark:text-rose-100'
                  : banner.severity === 'warning'
                    ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                    : 'bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-800 text-blue-950 dark:text-blue-100'
              }`}
            >
              <div className="max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-8 py-2 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-bold shrink-0">{banner.title}:</span>
                  <span className="truncate">{banner.message}</span>
                </div>
                {banner.dismissible && (
                  <button
                    type="button"
                    onClick={() => setDismissedBroadcastIds((prev) => [...prev, banner.id])}
                    className="p-1 opacity-70 hover:opacity-100 rounded cursor-pointer shrink-0"
                    aria-label="Dismiss announcement"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

      {/* Persistent Super Admin User-Testing Banner */}
      {isRealSuperAdmin && activeImpersonatedMember && (
        <div
          id="superadmin-impersonation-banner"
          role="status"
          aria-live="polite"
          className="bg-amber-50 dark:bg-amber-950/80 border-b border-amber-300 dark:border-amber-800/80 text-amber-950 dark:text-amber-100"
        >
          <div className="max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-amber-600 text-white shrink-0">
                <Eye className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 text-xs leading-snug">
                <span className="font-bold tracking-tight">Testing View:</span>{' '}
                <span className="font-semibold">{activeImpersonatedMember.name}</span>{' '}
                <span className="text-amber-800 dark:text-amber-300">
                  (@{activeImpersonatedMember.username} · {userRoleLabel}
                  {activeCompany?.name ? ` · ${activeCompany.name}` : ''})
                </span>
                <span className="hidden xl:inline text-amber-800/90 dark:text-amber-300/90">
                  {' '}— Permissions, navigation &amp; engineer workflows mirror this user. Your Super Admin session stays active.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {teamMembers.filter((m) => m.status !== 'suspended').length > 1 && (
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span className="sr-only">Switch to another test user</span>
                  <select
                    id="impersonation-banner-user-select"
                    value={activeImpersonatedMember.id}
                    onChange={(e) => {
                      const next = teamMembers.find((m) => m.id === e.target.value);
                      if (next) handleStartImpersonation(next);
                    }}
                    className="h-7 px-2 text-xs font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-amber-300 dark:border-amber-700 rounded-md focus:outline-none focus:border-amber-600 cursor-pointer max-w-[200px]"
                  >
                    {teamMembers
                      .filter((m) => m.status !== 'suspended')
                      .map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name} ({formatCompanyMemberRoleLabel(normalizeCompanyMemberRole(member.role))})
                        </option>
                      ))}
                  </select>
                </label>
              )}

              <button
                id="exit-impersonation-btn"
                type="button"
                onClick={handleExitImpersonation}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 rounded-md transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Return to Super Admin</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6">
        {/* Quota Exceeded Friendly Banner */}
        {!isDemoMode && cloudSyncStatus === 'quota_exceeded' && (
          <div className="mb-4">
            <QuotaExceededBanner
              onDismiss={() => setCloudErrorMessage(null)}
              onRetry={handleRetryCloudSync}
            />
          </div>
        )}

        {/* PPM Completion Success Toast / Banner */}
        {ppmCompletionNotice && (
          <div
            id="ppm-completion-success-notice"
            className="mb-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3 shadow-2xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-1.5 rounded-lg bg-emerald-600 text-white shrink-0">
                <Check className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-950 dark:text-emerald-100 tracking-tight truncate">
                  {ppmCompletionNotice.headline}
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 truncate">
                  {ppmCompletionNotice.detail}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPpmCompletionNotice(null);
                  setActiveView('changelog');
                }}
                className="px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-white dark:bg-emerald-900/60 hover:bg-emerald-100 dark:hover:bg-emerald-900 border border-emerald-300 dark:border-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                View Audit Trail
              </button>
              <button
                type="button"
                onClick={() => setPpmCompletionNotice(null)}
                className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-white p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                title="Dismiss notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <Suspense fallback={<ViewLoadingFallback />}>
          {activeView === 'home' ? (
            <HomeOverviewView
              key={`home-${activeCompanyId}`}
              assets={assets}
              ppmRegimes={ppmRegimes}
              contractors={contractors}
              callouts={linkedCallouts}
              reactiveJobs={effectiveReactiveJobs}
              personalJobs={personalJobs}
              documents={complianceDocuments}
              stats={summaryStats}
              activeCompanyId={activeCompanyId}
              activeCompanyName={activeCompany?.name || DEFAULT_COMPANY_NAME}
              userDisplayName={currentUserDisplayName}
              onNavigateView={(view) => handleHeaderSetActiveView(view)}
              onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
              onFilterOverdueInRegister={handleFilterOverdueFromBanner}
              onFilterBuildingInRegister={handleFilterBuildingFromSummary}
              onFilterBSRIAInRegister={handleFilterBSRIAFromSummary}
              onFilterSFGInRegister={handleFilterSFGFromSummary}
              onFilterSystemInRegister={handleFilterSystemFromHome}
              onOpenNewAsset={handleOpenNewAssetModal}
              onOpenNewCallout={() => {
                setPreselectedAssetIdForCallout(undefined);
                setIsNewCalloutOpen(true);
              }}
              onOpenNewPersonalJob={() => handleOpenNewPersonalJob('aware')}
              onQuickCreatePersonalJob={handleSavePersonalJob}
              onMovePersonalJobStage={handleMovePersonalJobStage}
              onOpenEditPersonalJob={handleOpenEditPersonalJob}
              onOpenAssetPassport={handleOpenAssetPassport}
              onOpenAssetBreakdownAudit={handleOpenAssetBreakdownAudit}
              onCompletePpmAsset={(asset, regime) =>
                handleOpenSinglePpmComplete(
                  asset,
                  regime?.assignedTo || asset.assignedTo,
                  undefined,
                  undefined,
                  regime
                )
              }
              onOpenCalloutDetail={handleOpenCalloutDetail}
              onOpenUpdateCallout={(c) => setCalloutToUpdate(c)}
              onQuickSaveCallout={handleSaveCallout}
              onStartReactiveJob={handleStartReactiveJob}
              onCompleteReactiveJob={(job) =>
                handleCompleteReactiveJob(job, 'Resolved and closed from Estates Overview')
              }
              onOpenEmergencyDirectory={handleOpenEmergencyDirectory}
              onExportPdf={handleExportPdf}
              onOpenBoardPack={canAccessBoardPack ? handleOpenBoardPack : undefined}
              onOpenFrameworkGuide={handleOpenFrameworkGuideModal}
              onOpenUserGuide={handleOpenUserGuideModal}
              onOpenSiteCommercialView={(building) => {
                const siteQuotes = quotes.filter((q) => (q.building || '') === building);
                const sitePos = purchaseOrders.filter((po) => (po.building || '') === building);
                setCustomerCommercialScope({
                  title: `Site: ${building}`,
                  quotes: siteQuotes,
                  purchaseOrders: sitePos,
                });
              }}
              purchaseOrders={purchaseOrders}
              contractorSubmissions={contractorSubmissions}
              inventorySkus={inventorySkus}
              notifications={tenantNotifications}
              teamMembers={teamMembers}
              rbacActor={rbacActor}
              canManageJobs={canManageJobs}
              canApprovePo={canApprovePoForTriage}
              onAssignReactiveJob={handleAssignReactiveJob}
              onOpenReactiveJob={(job) =>
                handleNavigateRelationalEntity('reactive', job.id, job.referenceNumber)
              }
              onApprovePo={handleApprovePoFromTriage}
              onInspectPo={handleOpenEditPo}
              onOpenContractorReviewQueue={() => setIsContractorReviewQueueOpen(true)}
              onSendRenewalLink={handleOpenShareComplianceLink}
              onOpenDocumentVault={() => handleHeaderSetActiveView('document-vault')}
              contractorVisitsCount={contractorSiteVisits.length}
              onOpenModulePipeline={(target) => {
                if (target === 'reactive') {
                  setReactiveSidebarSubTab('pipeline');
                  handleHeaderSetActiveView('reactive');
                } else if (target === 'ppm') {
                  setPpmInitialViewMode('pipeline');
                  handleHeaderSetActiveView('ppm-schedule');
                } else if (target === 'commercial') {
                  setJobCostingInitialTab('pipeline');
                  handleHeaderSetActiveView('job-costing');
                } else if (target === 'vault') {
                  setVaultInitialTab('pipeline');
                  handleHeaderSetActiveView('document-vault');
                } else if (target === 'gate') {
                  setContractorsSubTab('ptw-gate');
                  setPermitsInitialTab('pipeline');
                  handleHeaderSetActiveView('contractors');
                } else if (target === 'assets') {
                  setAssetRegisterInitialViewMode('pipeline');
                  handleHeaderSetActiveView('table');
                }
              }}
            />
          ) : activeView === 'ppm-schedule' ? (
            <MonthlyPpmScheduleView
              key={`ppm-${activeCompanyId}`}
              assets={assets}
              ppmRegimes={ppmRegimes}
              explicitGroups={explicitAssetGroups}
              aliasRules={assetAliasRules}
              contractors={contractors}
              purchaseOrders={scopedPurchaseOrdersForRole}
              documents={scopedDocumentsForRole}
              siteVisits={contractorSiteVisits}
              callouts={linkedCallouts}
              reactiveJobs={effectiveReactiveJobs}
              buildings={buildings}
              activeCompanyName={activeCompany?.name || DEFAULT_COMPANY_NAME}
              onOpenAssetPassport={handleOpenAssetPassport}
              onOpenGroupedAssets360={handleOpenGroupCardIn360}
              onOpenPurchaseOrder={handleOpenEditPo}
              onOpenAssetBreakdownAudit={handleOpenAssetBreakdownAudit}
              onOpenCalloutDetail={handleOpenCalloutDetail}
              onOpenContractorPassport={handleOpenContractorPassport}
              onViewCompanyAssetsInRegister={handleViewContractorAssets}
              onExportPpmSchedule={handleExportPpmSchedule}
              onCompletePpmAsset={handleOpenSinglePpmComplete}
              onCompletePpmGroup={handleCompletePpmGroup}
              onCompletePpmMonthBatch={handleCompletePpmMonthBatch}
              onEscalatePpmAsset={handleEscalatePpmAsset}
              initialViewMode={ppmInitialViewMode}
            />
          ) : activeView === 'risk-intelligence' ? (
            <div key={`risk-hub-${activeCompanyId}`} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl px-3.5 py-2.5">
                <div className="inline-flex items-center rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-1 border border-[#E5E7EB] dark:border-slate-800">
                  {(
                    [
                      { id: 'overview', label: 'BSRIA Risk Heatmap & KPIs' },
                      { id: 'sfg20-governance', label: 'SFG20 Governance & Tailoring' },
                      { id: 'sfg20-resources', label: 'SFG20 Resource & Closed-Loop' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      id={`risk-subtab-${tab.id}`}
                      type="button"
                      onClick={() => setRiskSubTab(tab.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        riskSubTab === tab.id
                          ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                          : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400 hidden sm:inline">
                  Official 4-Colour SFG20 (Red · Pink · Amber · Green) &amp; BSRIA Governance
                </span>
              </div>

              {riskSubTab === 'overview' ? (
                <SummaryCards
                  key={`summary-${activeCompanyId}`}
                  stats={summaryStats}
                  assets={assets}
                  buildings={buildings}
                  currentSFGFilter={filters.sfg20Tier}
                  onFilterSFG={handleFilterSFGFromSummary}
                  currentGroupFilter={filters.assetGroupFilter}
                  onFilterGroup={handleFilterGroupFromSummary}
                  currentDueFilter={filters.ppmDueStatus}
                  onFilterDue={handleFilterDueFromSummary}
                  currentBuildingFilter={filters.building}
                  currentBSRIAFilter={filters.bsriaRisk}
                  onFilterBuilding={handleFilterBuildingFromSummary}
                  onFilterBSRIA={handleFilterBSRIAFromSummary}
                  onFilterBuildingAndRisk={handleFilterBuildingAndRiskFromSummary}
                  activeView="risk-intelligence"
                  onNavigateToRegister={handleNavigateToRegister}
                />
              ) : (
                <Sfg20ComplianceHubView
                  assets={scopedAssetsForRole}
                  ppmRegimes={ppmRegimes}
                  contractors={contractors}
                  teamMembers={teamMembers}
                  reactiveJobs={effectiveReactiveJobs}
                  documents={scopedDocumentsForRole}
                  activeCompanyId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
                  activeCompanyName={activeCompanyDisplayName}
                  currentUserName={currentUserDisplayName}
                  canEdit={isDemoMode || rbacPermissions.canManageComplianceVault || isAdmin}
                  initialSubTab={riskSubTab === 'sfg20-resources' ? 'resources' : 'governance'}
                  onSubTabChange={(nextTab) => {
                    setRiskSubTab(nextTab === 'resources' ? 'sfg20-resources' : 'sfg20-governance');
                    setActiveSidebarSubItemId(
                      nextTab === 'resources' ? 'risk-sfg20-resources' : 'risk-sfg20-governance',
                    );
                  }}
                  onSaveRegime={handleSavePpmRegime}
                  onOpenAssetPassport={handleOpenAssetPassport}
                  onOpenDocumentVault={() => handleHeaderSetActiveView('document-vault')}
                />
              )}
            </div>
          ) : activeView === 'reactive' || activeView === 'callouts' ? (
            <ReactiveBreakdownView
              key={`reactive-${activeCompanyId}`}
              activeCompany={
                activeCompany || {
                  id: activeCompanyId,
                  name: DEFAULT_COMPANY_NAME,
                  code: DEFAULT_COMPANY_CODE,
                  status: 'active',
                  createdAt: new Date(0).toISOString(),
                  createdBy: 'System',
                  updatedAt: new Date(0).toISOString(),
                }
              }
              jobs={effectiveReactiveJobs}
              callouts={linkedCallouts}
              contractors={contractors}
              assets={assets}
              explicitGroups={explicitAssetGroups}
              aliasRules={assetAliasRules}
              relationalDataset={relationalDataset}
              onNavigateEntity={handleNavigateRelationalEntity}
              onOpenConnectionMap={openConnectionMap}
              canLinkRecords={isDemoMode || canManageJobs || isAdmin}
              onLinkRecord={handleLinkEntityRelation}
              onUnlinkRecord={handleUnlinkEntityRelation}
              teamMembers={teamMembers}
              currentActor={currentEngineerActor}
              isAdmin={isAdmin || isDemoMode}
              canManageJobs={canManageJobs}
              isDemoMode={isDemoMode}
              onCreateJob={handleCreateReactiveJob}
              onOpenNewJob={(defaultType) => {
                setPreselectedAssetIdForCallout(undefined);
                setNewJobDefaultType(defaultType);
                setNewJobInitialContext(null);
                setIsNewCalloutOpen(true);
              }}
              onOpenCalloutDetail={handleOpenCalloutDetail}
              onOpenUpdateCallout={(c) => setCalloutToUpdate(c)}
              onDeleteCallout={handleDeleteCallout}
              onAssignJob={handleAssignReactiveJob}
              onClaimAndStart={handleClaimAndStartReactiveJob}
              onStartJob={handleStartReactiveJob}
              onPauseJob={handlePauseReactiveJob}
              onResumeJob={handleResumeReactiveJob}
              onAddNote={handleAddReactiveJobNote}
              onAddClientUpdate={handleAddClientUpdateOnJob}
              onUpdateInternalNotes={handleUpdateInternalNotesOnJob}
              onUpdatePermitToWork={handleUpdatePermitToWorkOnJob}
              onBulkAssignJobs={handleBulkAssignReactiveJobs}
              onCompleteJob={handleCompleteReactiveJob}
              onReopenJob={handleReopenReactiveJob}
              onLinkAsset={handleLinkAssetToReactiveJob}
              onDeleteJob={canManageJobs || isAdmin ? handleDeleteReactiveJob : undefined}
              onOpenAsset={(assetCodeOrId) => {
                const matched = assets.find(
                  (a) =>
                    a.id === assetCodeOrId ||
                    a.assetCode.toLowerCase() === assetCodeOrId.toLowerCase()
                );
                if (matched) setViewingPassportAsset(matched);
              }}
              onEscalateToCallout={(job) => {
                setPreselectedAssetIdForCallout(job.assetId);
                setNewJobDefaultType('contractor');
                setNewJobInitialContext({
                  description: job.description,
                  site: job.site,
                  location: job.location,
                  priority: job.urgency,
                  sourceReactiveJobId: job.id,
                });
                setIsNewCalloutOpen(true);
              }}
              onOpenEngineerMobile={() => setIsEngineerMobileOpen(true)}
              onQrJobSubmitted={(job) => {
                applyLocalReactiveJobUpdate(job);
              }}
              onSeedRandomEngineersAndJobs={handleSeedRandomEngineersAndJobs}
              publicReports={tenantPublicReports}
              onUpdatePublicReportStatus={handleUpdatePublicReportStatus}
              onConvertPublicReportToCallout={handleConvertPublicReportToCallout}
              onPublicReportSubmitted={handlePublicReportSubmitted}
              tenantBranding={tenantBranding}
              onTenantBrandingSaved={setTenantBranding}
              initialSubTab={
                calloutInitialSubTab === 'qr-studio' ? 'qr-page' : reactiveSidebarSubTab
              }
              initialQrAssetId={calloutInitialQrAssetId}
              onConsumeInitialSubTab={() => {
                setCalloutInitialSubTab('log');
                setCalloutInitialQrAssetId(null);
                setReactiveSidebarSubTab(undefined);
              }}
              openPopoutTrigger={reactivePopoutTrigger}
              documents={complianceDocuments}
              onUploadDocument={handleUploadComplianceDocument}
              onDeleteDocument={handleDeleteComplianceDocument}
              purchaseOrders={purchaseOrders}
              quotes={quotes}
              onCreatePurchaseOrder={handleOpenCreatePo}
              onEditPurchaseOrder={handleOpenEditPo}
              onDownloadPurchaseOrderPdf={handleDownloadPurchaseOrderPdf}
              onApprovePurchaseOrder={handleApprovePurchaseOrder}
              onCreateQuote={(seed) => {
                setEditingQuote(null);
                setRevisionBaseQuote(null);
                setQuoteEditorSeed(seed);
                setIsQuoteEditorOpen(true);
              }}
              onRequestContractorQuote={(job) =>
                handleOpenRequestContractorRfq({
                  title: `RFQ: ${job.referenceNumber} — ${job.description.slice(0, 80)}`,
                  reactiveJobId: job.id,
                  reactiveJobRef: job.referenceNumber,
                  assetId: job.assetId,
                  assetCode: job.assetCode,
                  building: job.site,
                  defaultJobBrief: job.description,
                })
              }
              onConvertQuoteToPo={(quote) => void handleConvertQuoteToPo(quote)}
              onOpenCustomerCommercialView={(scope) => setCustomerCommercialScope(scope)}
              personalJobs={personalJobs}
              permitsToWork={permitsToWork}
              siteVisits={contractorSiteVisits}
              onOpenContractorPassport={handleOpenContractorPassport}
              onOpenQuote={(quote) =>
                handleNavigateRelationalEntity('quote', quote.id, quote.quoteNumber)
              }
              onOpenPermitsGate={() => {
                setContractorsSubTab('ptw-gate');
                setActiveSidebarSubItemId('sub-contractors-ptw');
                handleHeaderSetActiveView('contractors');
              }}
              onOpenDocumentVault={() => handleHeaderSetActiveView('document-vault')}
              onOpenPersonalJobs={() => handleHeaderSetActiveView('my-jobs')}
            />
          ) : activeView === 'connected-hub' ? (
            <UnifiedConnectedHubView
              key={`connected-hub-${activeCompanyId}`}
              dataset={relationalDataset}
              initialTab={connectedHubInitialTab}
              canViewCommercial={Boolean(
                isDemoMode
                  ? rbacActor.baseRole === 'admin' ||
                      rbacActor.canApprovePOs ||
                      rbacActor.isReadOnlyClientApprover
                  : rbacPermissions.canManageContractorsAndCommercial ||
                      rbacPermissions.canApprovePOs ||
                      rbacPermissions.canViewReadOnlyClientCommercial
              )}
              canApprovePos={Boolean(
                isDemoMode
                  ? rbacActor.baseRole === 'admin' || rbacActor.canApprovePOs
                  : rbacPermissions.canApprovePOs
              )}
              onNavigateEntity={handleNavigateRelationalEntity}
              onOpenAsset360={handleOpenAsset360}
              onCreatePoForThread={(thread) =>
                handleOpenCreatePo({
                  title: thread.title,
                  assetId: thread.asset?.id,
                  assetCode: thread.asset?.assetCode,
                  building: thread.building,
                  calloutId: thread.callout?.id,
                  calloutRef: thread.callout?.referenceNumber,
                  reactiveJobId: thread.reactiveJob?.id,
                  reactiveJobRef: thread.reactiveJob?.referenceNumber,
                  ppmRegimeId: thread.ppmRegime?.id,
                  ppmRegimeName: thread.ppmRegime?.regimeName,
                  contractorId: thread.contractor?.id,
                  contractorName: thread.contractorName,
                })
              }
              onReviewQuotesForThread={(thread) => {
                const rfqId = thread.quotes.find((q) => q.rfqGroupId)?.rfqGroupId;
                if (rfqId) {
                  setComparingRfqGroupId(rfqId);
                } else if (thread.bestQuote) {
                  handleNavigateRelationalEntity(
                    'quote',
                    thread.bestQuote.id,
                    thread.bestQuote.quoteNumber
                  );
                } else {
                  setActiveView('job-costing');
                }
              }}
              onUploadPaperworkForThread={(thread) => {
                if (thread.asset) {
                  handleOpenAssetPassport(thread.asset, 'documents');
                } else {
                  setActiveView('document-vault');
                }
              }}
              onRequestCertViaMagicLink={(thread) => {
                if (thread.po) {
                  handleOpenShareLinkForPo(thread.po);
                } else if (thread.callout) {
                  handleOpenShareLinkForCallout(thread.callout);
                } else {
                  setActiveView('document-vault');
                }
              }}
              onApprovePoPayment={async (thread) => {
                if (thread.po) {
                  await handleApprovePurchaseOrder(thread.po);
                }
              }}
            />
          ) : activeView === 'document-vault' ? (
            <DocumentVaultView
              key={`document-vault-${activeCompanyId}`}
              documents={scopedDocumentsForRole}
              assets={scopedAssetsForRole}
              explicitGroups={explicitAssetGroups}
              aliasRules={assetAliasRules}
              contractors={contractors}
              ppmRegimes={ppmRegimes}
              activeCompanyId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
              activeCompanyName={activeCompanyDisplayName}
              canDelete={isDemoMode || rbacPermissions.canManageComplianceVault}
              isDemoMode={isDemoMode}
              initialTab={vaultInitialTab}
              onUploadDocument={handleUploadComplianceDocument}
              onDeleteDocument={handleDeleteComplianceDocument}
              onOpenAssetPassport={handleOpenAssetPassport}
              onOpenContractorPassport={handleOpenContractorPassport}
              onChaseContractor={handleOpenShareComplianceLink}
            />
          ) : activeView === 'job-costing' ? (
            <JobCostingView
              key={`job-costing-${activeCompanyId}`}
              initialCommercialTab={jobCostingInitialTab}
              purchaseOrders={scopedPurchaseOrdersForRole}
              quotes={scopedQuotesForRole}
              assets={scopedAssetsForRole}
              explicitGroups={explicitAssetGroups}
              aliasRules={assetAliasRules}
              siteVisits={contractorSiteVisits}
              commercialVisibilitySettings={commercialVisibilitySettings}
              costCodes={costCodes}
              documents={scopedDocumentsForRole}
              contractors={contractors}
              buildings={buildings}
              companyName={activeCompanyDisplayName}
              orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
              approvalThresholdGbp={poApprovalThresholdGbp}
              canEdit={isDemoMode || rbacPermissions.canManageContractorsAndCommercial}
              canApprove={isDemoMode || rbacPermissions.canApprovePOs}
              isAdmin={isDemoMode || isAdmin}
              currentActorName={currentIdentity || currentUserDisplayName || 'Estates Manager'}
              onChangeApprovalThreshold={handleChangePoApprovalThreshold}
              onCreatePo={handleOpenCreatePo}
              onEditPo={handleOpenEditPo}
              onDeletePo={handleDeletePurchaseOrder}
              onApprovePo={handleApprovePurchaseOrder}
              onRejectPo={handleRejectPurchaseOrder}
              onTransitionPo={handleTransitionPurchaseOrder}
              onDownloadPoPdf={handleDownloadPurchaseOrderPdf}
              onSaveCostCode={handleSaveCostCode}
              onDeleteCostCode={handleDeleteCostCode}
              pendingContractorSubmissionsCount={pendingContractorSubmissionsCount}
              onOpenContractorInbox={() => setIsContractorReviewQueueOpen(true)}
              onShareContractorLinkForPo={handleOpenShareLinkForPo}
              onCreateQuote={(seed) => {
                setEditingQuote(null);
                setRevisionBaseQuote(null);
                setQuoteEditorSeed(seed || null);
                setIsQuoteEditorOpen(true);
              }}
              onEditQuote={(quote) => {
                setRevisionBaseQuote(null);
                setQuoteEditorSeed(null);
                setEditingQuote(quote);
                setIsQuoteEditorOpen(true);
              }}
              onCreateQuoteRevision={(quote) => {
                setEditingQuote(null);
                setQuoteEditorSeed(null);
                setRevisionBaseQuote(quote);
                setIsQuoteEditorOpen(true);
              }}
              onDeleteQuote={handleDeleteQuote}
              onConvertQuoteToPo={async (quote) => {
                await handleConvertQuoteToPo(quote);
              }}
              onCompareRfqGroup={(rfqId) => setComparingRfqGroupId(rfqId)}
              onRequestContractorRfq={handleOpenRequestContractorRfq}
              onUpdateCommercialVisibility={handleUpdateCommercialVisibility}
              onCustomerApproveQuote={handleCustomerApproveQuote}
              onCustomerRequestRevision={handleCustomerRequestRevision}
              inventorySkus={inventorySkus}
              onSaveInventorySku={handleSaveInventorySku}
              onDeleteInventorySku={handleDeleteInventorySku}
              onNavigateEntity={handleNavigateRelationalEntity}
              onOpenConnectionMap={openConnectionMap}
              onOpenContractorPassport={handleOpenContractorPassport}
              onInspectAssetByCode={(code) => {
                const found = assets.find(
                  (a) => a.assetCode.trim().toLowerCase() === code.trim().toLowerCase()
                );
                if (found) handleOpenAssetPassport(found, 'costing');
              }}
            />
          ) : activeView === 'audit-trail' ? (
            <MaintenanceAuditTrailView
              key={`audit-trail-${activeCompanyId}`}
              assets={assets}
              callouts={linkedCallouts}
              reactiveJobs={effectiveReactiveJobs}
              activeCompanyName={activeCompanyDisplayName}
              onUpdateAssetReview={handleUpdateAssetAuditReview}
              onLogCalloutForAsset={(asset) => {
                setPreselectedAssetIdForCallout(asset.id);
                setIsNewCalloutOpen(true);
              }}
              onOpenAssetPassport={handleOpenAssetPassport}
              onOpenCalloutDetail={handleOpenCalloutDetail}
            />
          ) : activeView === 'contractors' ? (
            <div className="space-y-4">
              {/* Sub-Navigation: Vendor Directory vs Permits & Sign-In Gate vs On-Site Log & Cost Guide */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap items-center rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-1 border border-[#E5E7EB] dark:border-slate-800">
                  <button
                    type="button"
                    id="contractors-tab-directory"
                    onClick={() => {
                      setContractorsSubTab('directory');
                      setActiveSidebarSubItemId('sub-contractors-dir');
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      contractorsSubTab === 'directory'
                        ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                        : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                    }`}
                  >
                    Vendor Directory ({contractors.length})
                  </button>
                  <button
                    type="button"
                    id="contractors-tab-ptw-gate"
                    onClick={() => {
                      setContractorsSubTab('ptw-gate');
                      setActiveSidebarSubItemId('sub-contractors-ptw');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      contractorsSubTab === 'ptw-gate'
                        ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                        : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                    }`}
                  >
                    <span>Permits &amp; Sign-In Gate</span>
                    {contractorSiteVisits.filter((v) => v.gateStatus === 'blocked').length > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 tabular-nums">
                        {contractorSiteVisits.filter((v) => v.gateStatus === 'blocked').length} Blocked
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {contractorSiteVisits.filter((v) => v.gateStatus === 'on_site').length} On Site
                      </span>
                    )}
                  </button>
                  {(isDemoMode || isAdmin || canManageJobs || rbacPermissions.canManageContractorsAndCommercial) && (
                    <button
                      type="button"
                      id="contractors-tab-attendance-ledger"
                      onClick={() => {
                        setContractorsSubTab('attendance-ledger');
                        setActiveSidebarSubItemId('sub-contractors-attendance');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        contractorsSubTab === 'attendance-ledger'
                          ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                          : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                      }`}
                    >
                      <span>On-Site Log &amp; Cost Guide</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 dark:bg-slate-800 text-[#111827] dark:text-slate-200 tabular-nums">
                        {contractorSiteVisits.length}
                      </span>
                    </button>
                  )}
                </div>

                <div className="text-[11px] text-[#6B7280] dark:text-slate-400 hidden lg:block">
                  {contractorsSubTab === 'attendance-ledger'
                    ? 'Admin & Manager Monthly / Yearly Contractor Presence Tied to Quotes, Purchase Orders & Costs'
                    : 'UK HSE Permits-to-Work (Hot Works · LOTO · Height · Confined) & Zero-Hardware Reception QR Gate'}
                </div>
              </div>

              {contractorsSubTab === 'attendance-ledger' ? (
                <ContractorOnSiteLedgerView
                  companyName={activeCompanyDisplayName}
                  canAccess={Boolean(
                    isDemoMode || isAdmin || canManageJobs || rbacPermissions.canManageContractorsAndCommercial
                  )}
                  canCreatePo={Boolean(isDemoMode || isAdmin || canManageJobs || rbacPermissions.canApprovePOs)}
                  contractors={contractors}
                  assets={scopedAssetsForRole}
                  permits={permitsToWork}
                  visits={contractorSiteVisits}
                  purchaseOrders={purchaseOrders}
                  quotes={quotes}
                  initialContractorFilter={attendanceLedgerContractorFilter}
                  onOpenContractorPassport={handleOpenContractorPassport}
                  onOpenAssetPassport={handleOpenAssetPassport}
                  onOpenPurchaseOrder={(po) => handleNavigateRelationalEntity('po', po.id, po.poNumber)}
                  onOpenQuote={(quote) => handleNavigateRelationalEntity('quote', quote.id, quote.quoteNumber)}
                  onRaisePoForVisit={handleOpenCreatePo}
                  onOpenPermitsGate={() => {
                    setContractorsSubTab('ptw-gate');
                    setActiveSidebarSubItemId('sub-contractors-ptw');
                  }}
                  onOpenJobCosting={(tab) => {
                    setJobCostingInitialTab(tab);
                    handleHeaderSetActiveView('job-costing');
                  }}
                />
              ) : contractorsSubTab === 'ptw-gate' ? (
                <PermitsAndGateView
                  orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
                  companyName={activeCompanyDisplayName}
                  companyCode={activeCompany?.code || (isDemoMode ? 'JAM-DEMO' : undefined)}
                  companyBranding={resolvedCompanyBranding}
                  currentUserName={currentUserDisplayName}
                  canEdit={isDemoMode || canManageJobs || rbacPermissions.canManageComplianceVault || isAdmin}
                  contractors={contractors}
                  assets={scopedAssetsForRole}
                  explicitGroups={explicitAssetGroups}
                  aliasRules={assetAliasRules}
                  reactiveJobs={effectiveReactiveJobs}
                  purchaseOrders={purchaseOrders}
                  documents={scopedDocumentsForRole}
                  permits={permitsToWork}
                  visits={contractorSiteVisits}
                  initialTab={permitsInitialTab}
                  onSavePermit={handleSavePermitToWork}
                  onSaveVisit={handleSaveSiteVisit}
                  onSignOutVisit={handleSignOutSiteVisit}
                  onSendRenewalLink={(contractor, contractorName) => {
                    setShareContractorTarget({
                      scopeType: 'callout',
                      scopeId: contractor?.id || `renewal-${Date.now()}`,
                      scopeRef: `PLI / RAMS Renewal — ${contractorName}`,
                      scopeSummary: `Upload renewed Public Liability Insurance & RAMS to unlock Reception Gate entry for ${contractorName}.`,
                      contractorId: contractor?.id,
                      contractorName,
                      contractorEmail: contractor?.email,
                    });
                  }}
                  onOpenAssetPassport={handleOpenAssetPassport}
                  onOpenContractorPassport={handleOpenContractorPassport}
                  onOpenPoModal={(po) => handleNavigateRelationalEntity('po', po.id, po.poNumber)}
                  onOpenDocumentVault={() => handleHeaderSetActiveView('document-vault')}
                  onOpenOnSiteLedger={
                    isDemoMode || isAdmin || canManageJobs || rbacPermissions.canManageContractorsAndCommercial
                      ? () => {
                          setAttendanceLedgerContractorFilter('all');
                          setContractorsSubTab('attendance-ledger');
                          setActiveSidebarSubItemId('sub-contractors-attendance');
                        }
                      : undefined
                  }
                />
              ) : (
                <>
                  {contractorImportNotice && (
                    <div
                      id="contractor-import-success-notice"
                      className="mb-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 rounded-full bg-emerald-600 text-white">
                          <Check className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Contractor Directory Ingested Successfully
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            Processed {contractorImportNotice.count} contractor records ({contractorImportNotice.mode} mode).
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {undoImportState && undoImportState.type === 'contractors' && (
                          <button
                            type="button"
                            id="btn-undo-contractor-import"
                            onClick={handleUndoImport}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>Undo</span>
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setContractorImportNotice(null);
                            setUndoImportState(null);
                          }}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  <ContractorsView
                    key={`contractors-${activeCompanyId}`}
                    contractors={contractors}
                    assets={assets}
                    siteVisits={contractorSiteVisits}
                    onOpenNewContractor={handleOpenNewContractorModal}
                    onOpenImportContractors={handleOpenContractorImportModal}
                    onViewContractorDetails={handleOpenContractorPassport}
                    onEditContractor={handleEditContractorFromView}
                    onDeleteContractor={handleDeleteContractorFromView}
                    onStatusChange={handleContractorStatusChange}
                    onOpenEmergencyDirectory={handleOpenEmergencyDirectory}
                    onViewContractorAssets={handleViewContractorAssets}
                    onCompleteContractorPpms={handleCompleteContractorPpms}
                    onOpenContractorAttendanceLog={
                      isDemoMode || isAdmin || canManageJobs || rbacPermissions.canManageContractorsAndCommercial
                        ? (contractor) => {
                            setAttendanceLedgerContractorFilter(contractor.id);
                            setContractorsSubTab('attendance-ledger');
                            setActiveSidebarSubItemId('sub-contractors-attendance');
                          }
                        : undefined
                    }
                  />
                </>
              )}
            </div>
          ) : activeView === 'my-jobs' ? (
            <PersonalJobTrackerView
              key={`my-jobs-${activeCompanyId}`}
              jobs={personalJobs}
              assignedJobs={assignedByMeJobs}
              assets={assets}
              teamMembers={teamMembers}
              canManageJobs={canManageJobs}
              currentUserDisplayName={currentUserDisplayName}
              onOpenNewJob={handleOpenNewPersonalJob}
              onOpenAssignJob={handleOpenAssignPersonalJob}
              onOpenEditJob={handleOpenEditPersonalJob}
              onMoveJobStage={handleMovePersonalJobStage}
              onDeleteJob={handleDeletePersonalJob}
              onOpenLinkedAsset={handleOpenPersonalJobLinkedAsset}
              onAddExampleJobs={handleAddExamplePersonalJobs}
            />
          ) : activeView === 'data-hub' ? (
            <DataHubView
              key={`data-hub-${activeCompanyId}-${dataHubInitialTab}`}
              activeCompanyName={activeCompanyDisplayName}
              assets={assets}
              filteredAssets={filteredAssets}
              selectedIds={selectedIds}
              contractors={contractors}
              callouts={linkedCallouts}
              reactiveJobs={effectiveReactiveJobs}
              documents={complianceDocuments}
              explicitGroups={explicitAssetGroups}
              aliasRules={assetAliasRules}
              tenantId={relationalTenantId}
              isDemoMode={isDemoMode}
              initialTab={dataHubInitialTab}
              onOpenAssetImport={handleOpenUploadModal}
              onOpenPpmScheduleImport={handleOpenPpmScheduleImportModal}
              onOpenContractorImport={handleOpenContractorImportModal}
              onExportAssetsScoped={handleExportAssetsScoped}
              onExportCompliancePack={handleExportCompliancePack}
              onExportGroupAuditBundlePdf={handleExportGroupAuditBundlePdf}
              onExportContractors={handleExportContractors}
              onExportCallouts={handleExportCallouts}
              onOpenQRStickerSheet={handleOpenQRStickerSheet}
              onOpenCloudSync={handleOpenCloudSyncModal}
              onNavigateToRegister={handleNavigateToRegister}
            />
          ) : activeView === 'changelog' ? (
            <ChangeLogView
              sessionChanges={sessionChanges}
              assets={assets}
              onClearLog={() => {
                if (!requireAuth('clear the shared Estates CAFM Change Log')) return;
                clearSessionChanges();
                setSessionChanges([]);
                clearChangeLogsFromCloud()
                  .then(() => setCloudChangeLogsCount(0))
                  .catch((err) => console.warn('Could not clear cloud change logs:', err));
              }}
              onViewAsset={(assetCode) => {
                const matched = assets.find(
                  (a) => a.assetCode.toLowerCase() === assetCode.toLowerCase()
                );
                if (matched) {
                  setViewingPassportAsset(matched);
                } else {
                  setFilters({ ...INITIAL_FILTERS, searchQuery: assetCode });
                  setActiveView('table');
                }
              }}
              currentUser={currentIdentity}
              teamMembers={teamMembers}
              isSuperAdmin={Boolean(!isDemoMode && user && isSuperAdmin)}
              companies={Boolean(!isDemoMode && user && isSuperAdmin) ? companies : EMPTY_COMPANIES}
              activeCompanyId={activeCompanyId}
              onSwitchCompany={(companyId) => {
                void handleSwitchCompany(companyId, false);
              }}
            />
          ) : activeView === 'users' ? (
            <UserManagementView
              currentUser={user}
              isAdmin={isAdmin || isDemoMode}
              isSuperAdmin={Boolean(!isDemoMode && user && isSuperAdmin)}
              isDemoMode={isDemoMode}
              canImpersonateUsers={isRealSuperAdmin}
              impersonatedMemberId={activeImpersonatedMember?.id ?? null}
              onImpersonateUser={isRealSuperAdmin ? handleStartImpersonation : undefined}
              onExitImpersonation={isRealSuperAdmin ? handleExitImpersonation : undefined}
              activeCompany={activeCompany}
              resolvedBranding={resolvedCompanyBranding}
              onSaveCompanyBranding={handleSaveCompanyBranding}
              availableSites={buildings}
              teamMembers={teamMembers}
              onAddUser={handleAddTeamMember}
              onRemoveUser={handleRemoveTeamMember}
              onUpdateUserRole={handleUpdateTeamMemberRole}
              onUpdateMemberRbacFlags={handleUpdateMemberRbacFlags}
              onToggleEngineerSelfAssign={handleToggleEngineerSelfAssign}
              onRestoreDefaults={
                activeCompanyId === DEFAULT_COMPANY_ID ? handleRestoreDefaultTeamMembers : undefined
              }
              companyBackups={companyBackups}
              currentBackupCounts={currentCompanyBackupCounts}
              isLoadingBackups={isLoadingCompanyBackups}
              isCreatingBackup={isCreatingCompanyBackup}
              onRefreshBackups={refreshCompanyBackups}
              onCreateBackupNow={handleCreateCompanyBackupNow}
              onDownloadBackup={handleDownloadCompanyBackup}
              onLoadBackupPayload={loadCompanyBackupPayload}
              onExecuteRollback={handleExecuteCompanyRollback}
            />
          ) : activeView === 'companies' ? (
            <CompaniesManagementView
              isSuperAdmin={Boolean(user && isSuperAdmin)}
              companies={companies}
              activeCompanyId={activeCompanyId}
              onSwitchCompany={(companyId) => handleSwitchCompany(companyId, true)}
              activeModule={superAdminModule}
              onSelectModule={setSuperAdminModule}
              onCreateCompany={handleCreateCompany}
              onUpdateCompany={handleUpdateCompany}
              onDeleteCompany={handleDeleteCompany}
              onSeedDemoCompanies={handleSeedDemoCompanies}
              onProvisionPinUsers={handleProvisionPinUsers}
              onSyncAllCompaniesStatus={handleSyncAllCompaniesStatus}
              onSyncWorkingYearAllCompanies={handleSyncWorkingYearAllCompanies}
              provisionedPinUsers={provisionedPinUsers}
            />
          ) : activeView === 'board-presentations' && canAccessBoardPack ? (
            <BoardCompliancePackStudio
              variant="page"
              companyId={activeCompanyId}
              companyName={activeCompany?.name || DEFAULT_COMPANY_NAME}
              resolvedBranding={resolvedCompanyBranding}
              userDisplayName={currentUserDisplayName}
              buildings={buildings}
              assets={assets}
              ppmRegimes={ppmRegimes}
              callouts={linkedCallouts}
              reactiveJobs={effectiveReactiveJobs}
              documents={complianceDocuments}
              contractors={contractors}
              purchaseOrders={purchaseOrders}
              costCodes={costCodes}
              onLogReportActivity={handleLogBoardPackActivity}
            />
          ) : activeView === 'helpdesk' ? (
            <HelpdeskView
              initialSectionId={helpdeskInitialSectionId}
              userRole={helpdeskUserRole}
              learnedQas={helpdeskLearnedQas}
              onNavigateToView={handleHeaderSetActiveView}
              onOpenFloatingAssistant={handleOpenFloatingHelpdesk}
            />
          ) : activeView === 'customize-nav' ? (
            <NavigationCustomizerView
              layout={navigationLayout}
              onChangeLayout={handleChangeNavigationLayout}
              onDone={handleCloseNavigationCustomizer}
              currentUserDisplayName={currentUserDisplayName}
              isAdmin={isAdmin}
              isManagerOrAdmin={canAccessBoardPack}
              isSuperAdmin={Boolean(!isDemoMode && user && isSuperAdmin)}
              isDemoMode={isDemoMode}
              hasUser={Boolean(!isDemoMode && user)}
              hasOccupantPortal
            />
          ) : activeView === 'asset-360' ? (
            <Asset360View
              target={asset360Target}
              onChangeTarget={setAsset360Target}
              onBackToRegister={() => setActiveView('table')}
              dataset={relationalDataset}
              documents={scopedDocumentsForRole}
              changeLogs={sessionChanges}
              explicitGroups={explicitAssetGroups}
              aliasRules={assetAliasRules}
              tenantId={relationalTenantId}
              companyName={activeCompany?.name || DEFAULT_COMPANY_NAME}
              currentIdentity={currentIdentity || currentUserDisplayName || 'Estates Team'}
              canEdit={isDemoMode || rbacPermissions.canEditAssetsAndGroups}
              onNavigateEntity={handleNavigateRelationalEntity}
              onOpenAssetEdit={handleEditAssetFromTable}
              onOpenAssetPassport={handleOpenAssetPassport}
              onSaveGroup={handleSaveAssetGroup}
              onInspectGroupAssets={handleInspectAssetGroup}
              onOpenAliasMergeDrawer={() => setIsAliasMergeDrawerOpen(true)}
              onUploadDocument={handleUploadComplianceDocument}
              onVerifyDocument={handleVerifyComplianceDocument}
              onUpdateDocument={handleUpdateComplianceDocument}
              onAuditBundleExported={handleAsset360AuditBundleExported}
            />
          ) : activeView === 'engineer-workspace' && activeCompany ? (
            <EngineerExecutionWorkspace
              activeCompany={activeCompany}
              actor={rbacActor}
              reactiveJobs={scopedReactiveJobsForRole}
              assets={scopedAssetsForRole}
              ppmRegimes={ppmRegimes}
              documents={scopedDocumentsForRole}
              onClaimOpenPoolJob={handleClaimOpenPoolJob}
              onStartJob={handleStartReactiveJob}
              onPauseJob={handlePauseReactiveJob}
              onResumeJob={handleResumeReactiveJob}
              onCompleteJob={handleCompleteReactiveJob}
              onLogFault={handleLogEngineerFault}
              onConsumeBarcode={handleConsumeBarcodeOnJob}
              onAttachBeforeAfterPhoto={handleAttachBeforeAfterPhoto}
              onCompletePpmRegime={(asset, regime) => {
                setPpmCompletionTarget({
                  mode: 'single',
                  assets: [asset],
                  title: `Mark PPM Done · ${asset.assetCode} (${regime.regimeName})`,
                  subtitle: `${regime.frequency} regime · ${asset.assetDescription || asset.assetSystem}`,
                  defaultPerformedBy: rbacActor.displayName,
                  regime,
                });
              }}
              onOpenAssetSpecs={(asset) => handleOpenAssetPassport(asset, 'overview')}
              onOpenPinSwitch={!isDemoMode ? () => void handleSignOutUser() : undefined}
            />
          ) : activeView === 'standard-portal' && activeCompany ? (
            <StandardUserPortalView
              activeCompany={activeCompany}
              actor={rbacActor}
              myRequests={scopedReactiveJobsForRole}
              basicAssets={scopedAssetsForRole}
              checkDuplicateAlert={(query) =>
                findAnonymousDuplicateAlert(effectiveReactiveJobs, query)
              }
              clientPurchaseOrders={
                rbacActor.isReadOnlyClientApprover ? scopedPurchaseOrdersForRole : undefined
              }
              clientQuotes={
                rbacActor.isReadOnlyClientApprover ? scopedQuotesForRole : undefined
              }
              onSubmitFault={handleSubmitStandardUserFault}
              onConfirmResolution={handleConfirmRequesterResolution}
              onSignOut={isDemoMode ? handleExitDemoMode : () => void handleSignOutUser()}
            />
          ) : (
            <div className="space-y-4">
              {createdSuccessNotice && (
                <div
                  id="asset-created-success-banner"
                  className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Asset Registered
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                        {createdSuccessNotice.asset.assetCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                      {createdSuccessNotice.asset.assetDescription} · {createdSuccessNotice.asset.building}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewingPassportAsset(createdSuccessNotice.asset)}
                      className="px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 rounded-lg cursor-pointer"
                    >
                      Passport
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrStickerAssets([createdSuccessNotice.asset])}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatedSuccessNotice(null)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {cloneSuccessNotice && (
                <div
                  id="clone-success-alert"
                  className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <span className="text-xs text-slate-700 dark:text-slate-200">
                    Cloned <strong className="font-mono">{cloneSuccessNotice.count}</strong> asset(s) starting at{' '}
                    <strong className="font-mono">{cloneSuccessNotice.firstCode}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => setCloneSuccessNotice(null)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {restoreSuccessNotice && (
                <div
                  id="restore-success-alert"
                  className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <CloudDownload className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>
                      <strong>{restoreSuccessNotice.title}</strong> ({restoreSuccessNotice.assetsCount} assets · {restoreSuccessNotice.contractorsCount} contractors)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {restoreSuccessNotice.canUndo && undoImportState && (
                      <button
                        type="button"
                        onClick={handleUndoImport}
                        className="px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 rounded-lg cursor-pointer"
                      >
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRestoreSuccessNotice(null);
                        setUndoImportState(null);
                      }}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {ppmDeleteSuccessNotice && (
                <div
                  id="ppm-delete-success-alert"
                  className="bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <span className="text-xs text-slate-700 dark:text-slate-200">
                    Cleared PPM schedules for <strong className="font-mono">{ppmDeleteSuccessNotice.count}</strong> assets ({ppmDeleteSuccessNotice.scope}).
                  </span>
                  <button
                    type="button"
                    onClick={() => setPpmDeleteSuccessNotice(null)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {ppmImportSuccessNotice && (
                <div
                  id="ppm-import-success-alert"
                  className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <span className="text-xs text-slate-700 dark:text-slate-200">
                    Imported <strong className="font-mono">{ppmImportSuccessNotice.fileName}</strong> — {ppmImportSuccessNotice.updatedCount} updated, {ppmImportSuccessNotice.matchedCount} matched.
                  </span>
                  <div className="flex items-center gap-2">
                    {undoImportState && undoImportState.type === 'ppm' && (
                      <button
                        type="button"
                        onClick={handleUndoImport}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
                      >
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPpmImportSuccessNotice(null);
                        setUndoImportState(null);
                      }}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <OverdueAlertBanner
                overdueAssets={overdueAssets}
                onFilterOverdue={handleFilterOverdueFromBanner}
                onViewSchedule={handleViewScheduleFromBanner}
              />

              <FilterToolbar
                key={`filter-toolbar-${activeCompanyId}`}
                filters={filters}
                onFilterChange={setFilters}
                onResetFilters={handleResetAssetFilters}
                buildings={buildings}
                systems={systems}
                totalFiltered={filteredAssets.length}
                totalAssets={assets.length}
                unassignedCount={unassignedCount}
                onOpenNewAsset={handleOpenNewAssetModal}
                contractors={contractors}
                assets={assets}
              />

              <AssetTable
                key={`asset-table-${activeCompanyId}`}
                assets={filteredAssets}
                selectedIds={selectedIds}
                totalAssetsCount={assets.length}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={handleToggleSelectAll}
                onEditAsset={handleEditAssetFromTable}
                onQuickUpdatePPM={handleQuickUpdatePPM}
                onDeleteAsset={handleDeleteAsset}
                onOpenBatchEdit={handleOpenBatchEditModal}
                onBatchDelete={handleOpenBatchDeleteModal}
                onClearSelection={handleClearAssetSelection}
                onAutoAssignSFG20={handleAutoAssignSFG20}
                onOpenQRSticker={handleOpenSingleQrSticker}
                onOpenBatchQRStickers={handleOpenBatchQrStickers}
                onOpenPassport={handleOpenAssetPassport}
                onOpenAsset360={handleOpenAsset360}
                onOpenGroupedAssets360={handleOpenGroupedAssets360}
                onOpenNewAsset={handleOpenNewAssetModal}
                onOpenUpload={handleOpenUploadModal}
                onResetToDefault={handleConfirmReset}
                onCloneAssets={handleOpenCloneAssets}
                newlyCreatedAssetId={newlyCreatedAssetId}
                callouts={linkedCallouts}
                onOpenCalloutModal={handleOpenCalloutDetail}
                onOpenContractorByName={handleOpenContractorByName}
                onOpenAssetMaintenanceLog={handleOpenAssetMaintenanceLog}
                onCompletePpm={handleOpenSinglePpmComplete}
                onCompleteSelectedPpms={handleCompleteTableSelectedPpms}
                onLogNewCallout={(asset) => handleOpenNewCalloutForAsset(asset.id)}
                allAssetsForRiskCounts={assets}
                explicitGroups={explicitAssetGroups}
                aliasRules={assetAliasRules}
                tenantId={relationalTenantId}
                relationalDataset={relationalDataset}
                documents={complianceDocuments}
                initialViewMode={assetRegisterInitialViewMode}
                onOpenGroupIn360={handleOpenGroupCardIn360}
                onInspectAssetGroup={(grp) => handleInspectAssetGroup(grp.memberAssets, grp.name)}
                onExportGroupAuditBundle={(grp) => void handleExportGroupAuditBundlePdf(grp)}
                onPromoteVirtualGroup={handlePromoteVirtualGroupToExplicit}
                onOpenAliasMergeDrawer={() => setIsAliasMergeDrawerOpen(true)}
                onOpenPoById={(poId, poNum) => handleNavigateRelationalEntity('po', poId, poNum)}
              />
            </div>
          )}
        </Suspense>
      </main>

      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200/90 dark:border-slate-800 py-3 px-4 sm:px-6 lg:px-8 mt-auto transition-colors duration-150">
        <div className="max-w-[1920px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-4 h-4 rounded-xs object-contain"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-200">{BRAND_NAME}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>{activeCompany?.name || DEFAULT_COMPANY_NAME}</span>
          </div>
          <FooterClock />
        </div>
      </footer>
        </div>
      </div>

      {/* Modals (lazy-loaded on demand so inactive modal code never delays startup) */}
      <Suspense fallback={null}>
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
        {isNewAssetOpen && (
          <AssetCreationWindowModal
            isOpen={isNewAssetOpen}
            onClose={() => setIsNewAssetOpen(false)}
            onCreateAsset={handleCreateAsset}
            availableBuildings={buildings}
            availableSystems={systems}
            existingAssetCodes={assets.map((a) => a.assetCode)}
            existingAssets={assets}
          />
        )}

        {editingAsset && (
          <AssetEditWindowModal
            asset={editingAsset}
            isOpen={Boolean(editingAsset)}
            onClose={() => {
              setEditingAsset(null);
              setEditingAssetInitialTab('details');
              setEditingAssetHighlightCalloutId(null);
              setEditingAssetHighlightReactiveJobId(null);
            }}
            onSave={handleSaveAsset}
            onDelete={handleDeleteAsset}
            availableBuildings={buildings}
            availableSystems={systems}
            contractors={contractors}
            existingAssets={assets}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            ppmRegimes={ppmRegimes}
            customChecklistTemplates={customChecklistTemplates}
            orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            onSaveRegime={handleSavePpmRegime}
            onDeleteRegime={handleDeletePpmRegime}
            initialTab={editingAssetInitialTab}
            highlightedCalloutId={editingAssetHighlightCalloutId}
            highlightedReactiveJobId={editingAssetHighlightReactiveJobId}
            onOpenCalloutDetail={(c) => setViewingCalloutDetail(c)}
            onOpenUpdateCallout={(c) => setCalloutToUpdate(c)}
            onLogNewCallout={(asset) => handleOpenNewCalloutForAsset(asset.id)}
            onOpenQRSticker={(asset) => setQrStickerAssets([asset])}
            onOpenPassport={(asset) => handleOpenAssetPassport(asset)}
            onCloneAsset={(asset) => setAssetsToClone([asset])}
          />
        )}

        {/* Read-Only Asset Passport Modal (triggered via QR code scan or passport preview) */}
        {viewingPassportAsset && (
          <AssetPassportModal
            asset={viewingPassportAsset}
            isOpen={Boolean(viewingPassportAsset)}
            onClose={() => {
              drawerStackCtrl.closeAll();
              handleClosePassport();
            }}
            onOpenAsset360={handleOpenAsset360}
            contractors={contractors}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            documents={complianceDocuments}
            purchaseOrders={purchaseOrders}
            quotes={quotes}
            relationalDataset={relationalDataset}
            drawerStack={drawerStackCtrl.stack}
            onStackBack={handleDrawerStackBack}
            onStackJumpTo={handleDrawerStackJumpTo}
            onStackCloseAll={handleDrawerStackCloseAll}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onLinkRecord={handleLinkEntityRelation}
            onUnlinkRecord={handleUnlinkEntityRelation}
            canDeleteDocuments={
              isDemoMode || canManageJobs || isAdmin || rbacPermissions.canManageComplianceVault
            }
            canApprovePurchaseOrders={
              isDemoMode || canManageJobs || isAdmin || rbacPermissions.canApprovePOs
            }
            onUploadDocument={handleUploadComplianceDocument}
            onDeleteDocument={handleDeleteComplianceDocument}
            onCreatePurchaseOrder={handleOpenCreatePo}
            onEditPurchaseOrder={(po) =>
              handleNavigateRelationalEntity('po', po.id, po.poNumber)
            }
            onDownloadPurchaseOrderPdf={handleDownloadPurchaseOrderPdf}
            onApprovePurchaseOrder={handleApprovePurchaseOrder}
            onCreateQuote={(seed) => {
              setEditingQuote(null);
              setRevisionBaseQuote(null);
              setQuoteEditorSeed(seed);
              setIsQuoteEditorOpen(true);
            }}
            onRequestContractorQuote={(asset) =>
              handleOpenRequestContractorRfq({
                title: `RFQ: ${asset.assetCode} — ${asset.assetDescription}`,
                assetId: asset.id,
                assetCode: asset.assetCode,
                building: asset.building,
                contractorId: asset.contractorId,
                contractorName: asset.assignedContractor || asset.assignedTo,
              })
            }
            onConvertQuoteToPo={(quote) => void handleConvertQuoteToPo(quote)}
            onOpenCustomerCommercialView={(scope) => setCustomerCommercialScope(scope)}
            ppmRegimes={ppmRegimes}
            customChecklistTemplates={customChecklistTemplates}
            orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            canEditRegimes={
              isDemoMode ||
              canManageJobs ||
              isAdmin ||
              rbacPermissions.canConfigurePpm ||
              rbacPermissions.canManageComplianceVault
            }
            onSaveRegime={handleSavePpmRegime}
            onDeleteRegime={handleDeletePpmRegime}
            onCompleteRegime={(asset, regime) =>
              handleOpenSinglePpmComplete(
                asset,
                regime.assignedTo || asset.assignedTo,
                undefined,
                undefined,
                regime
              )
            }
            onSendPpmToContractor={handleOpenShareLinkForPpm}
            initialTab={passportInitialTab}
            highlightedCalloutId={passportHighlightCalloutId}
            highlightedReactiveJobId={passportHighlightReactiveJobId}
            onOpenCalloutModal={(callout) =>
              handleNavigateRelationalEntity('callout', callout.id, callout.referenceNumber)
            }
            onOpenContractorPassport={(contractor) =>
              handleNavigateRelationalEntity('contractor', contractor.id, contractor.companyName)
            }
            onLogNewCallout={(asset) => handleOpenNewCalloutForAsset(asset.id)}
            onOpenMaintenanceLog={handleOpenAssetMaintenanceLog}
            onOpenFullEditor={(asset) => {
              handleClosePassport();
              setEditingAssetInitialTab('details');
              setEditingAssetHighlightCalloutId(null);
              setEditingAssetHighlightReactiveJobId(null);
              setEditingAsset(asset);
            }}
            onOpenStickerPrint={(asset) => {
              setQrStickerAssets([asset]);
            }}
            onCompletePpm={(asset) => handleOpenSinglePpmComplete(asset)}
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
            branding={tenantBranding}
            tenantId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            isDemoMode={isDemoMode}
            callouts={linkedCallouts}
            publicReports={tenantPublicReports}
            onPublicReportSubmitted={handlePublicReportSubmitted}
            onOpenQrStudioForAsset={(asset) => {
              setQrStickerAssets(null);
              setCalloutInitialQrAssetId(asset.id);
              setCalloutInitialSubTab('qr-studio');
              setActiveView('reactive');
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
            existingAssets={assets}
            activeCompanyName={activeCompanyDisplayName}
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

        {/* Restore Cloud Backup & CAFM Register Modal with Individual or All Section Restore */}
        {isResetConfirmOpen && (
          <RestoreBackupModal
            isOpen={isResetConfirmOpen}
            onClose={() => setIsResetConfirmOpen(false)}
            onRestoreSnapshot={handleRestoreSnapshot}
            onRestoreLiveCloud={handleRestoreLiveCloud}
            onResetToDefault={handleConfirmReset}
            currentAssetsCount={assets.length}
            currentComplianceCount={localPpmCount}
            currentContractorsCount={contractors.length}
            currentCalloutsCount={callouts.length}
            currentPersonalJobsCount={personalJobs.length}
            currentChangeLogsCount={sessionChanges.length}
            currentUsersCount={teamMembers.length}
            cloudAssetsCount={cloudAssetsCount}
            cloudContractorsCount={cloudContractorsCount}
            cloudCalloutsCount={cloudCalloutsCount}
            user={user}
            isAdmin={isAdmin}
          />
        )}

        {/* Contractor Management Modals */}
        {isContractorModalOpen && (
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
        )}

        {/* Contractor Information & Profile Passport Modal */}
        {viewingContractorPassport && (
          <ContractorPassportModal
            isOpen={Boolean(viewingContractorPassport)}
            contractor={viewingContractorPassport}
            tenantId={relationalTenantId}
            assets={assets}
            ppmRegimes={ppmRegimes}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            documents={complianceDocuments}
            purchaseOrders={purchaseOrders}
            quotes={quotes}
            siteVisits={contractorSiteVisits}
            relationalDataset={relationalDataset}
            drawerStack={drawerStackCtrl.stack}
            onStackBack={handleDrawerStackBack}
            onStackJumpTo={handleDrawerStackJumpTo}
            onStackCloseAll={handleDrawerStackCloseAll}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onLinkRecord={handleLinkEntityRelation}
            onUnlinkRecord={handleUnlinkEntityRelation}
            canDeleteDocuments={isDemoMode || canManageJobs || isAdmin}
            canApprovePurchaseOrders={isDemoMode || canManageJobs || isAdmin}
            onUploadDocument={handleUploadComplianceDocument}
            onDeleteDocument={handleDeleteComplianceDocument}
            onCreatePurchaseOrder={handleOpenCreatePo}
            onEditPurchaseOrder={(po) =>
              handleNavigateRelationalEntity('po', po.id, po.poNumber)
            }
            onDownloadPurchaseOrderPdf={handleDownloadPurchaseOrderPdf}
            onApprovePurchaseOrder={handleApprovePurchaseOrder}
            onCreateQuote={(seed) => {
              setEditingQuote(null);
              setRevisionBaseQuote(null);
              setQuoteEditorSeed(seed);
              setIsQuoteEditorOpen(true);
            }}
            onRequestContractorQuote={(contractor) =>
              handleOpenRequestContractorRfq({
                title: `RFQ: ${contractor.companyName} Works Quote`,
                contractorId: contractor.id,
                contractorName: contractor.companyName,
              })
            }
            onConvertQuoteToPo={(quote) => void handleConvertQuoteToPo(quote)}
            onOpenCustomerCommercialView={(scope) => setCustomerCommercialScope(scope)}
            onSaveContractorContracts={handleSaveContractorContracts}
            onOpenAssetPassport={(asset) =>
              handleNavigateRelationalEntity('asset', asset.id, asset.assetCode)
            }
            onOpenCalloutDetail={(callout) =>
              handleNavigateRelationalEntity('callout', callout.id, callout.referenceNumber)
            }
            onOpenReactiveJob={(job) =>
              handleNavigateRelationalEntity('reactive', job.id, job.referenceNumber)
            }
            onOpenOnSiteLedger={
              isDemoMode || isAdmin || canManageJobs || rbacPermissions.canManageContractorsAndCommercial
                ? (c) => {
                    drawerStackCtrl.closeAll();
                    setViewingContractorPassport(null);
                    setAttendanceLedgerContractorFilter(c.id);
                    setContractorsSubTab('attendance-ledger');
                    setActiveSidebarSubItemId('sub-contractors-attendance');
                    handleHeaderSetActiveView('contractors');
                  }
                : undefined
            }
            onClose={() => {
              drawerStackCtrl.closeAll();
              setViewingContractorPassport(null);
            }}
            onEdit={(contractor) => {
              setViewingContractorPassport(null);
              setContractorToEdit(contractor);
              setIsContractorModalOpen(true);
            }}
            onViewContractorAssets={handleViewContractorAssets}
            onCompleteAssetPpm={(asset, contractorName) =>
              handleOpenSinglePpmComplete(asset, contractorName)
            }
            onCompleteContractorPpms={handleCompleteContractorPpms}
            onShareComplianceLink={handleOpenShareComplianceLink}
          />
        )}

        {/* Unified Single & Grouped PPM Completion Modal (stacked above Passports) */}
        {ppmCompletionTarget && (
          <CompletePpmModal
            target={ppmCompletionTarget}
            currentUserName={currentIdentity}
            customChecklistTemplates={customChecklistTemplates}
            contractors={contractors}
            teamMembers={teamMembers}
            onClose={() => setPpmCompletionTarget(null)}
            onConfirm={handleConfirmPpmCompletion}
            onEscalateAfterComplete={handleEscalatePpmAsset}
            onUploadDocument={handleUploadComplianceDocument}
          />
        )}

        {isAliasMergeDrawerOpen && (
          <AssetAliasMergeDrawer
            isOpen={isAliasMergeDrawerOpen}
            onClose={() => setIsAliasMergeDrawerOpen(false)}
            assets={assets}
            aliasRules={assetAliasRules}
            tenantId={relationalTenantId}
            currentIdentity={currentIdentity || currentUserDisplayName || 'Estates Team'}
            onSaveAliasRule={handleSaveAssetAliasRule}
            onDeleteAliasRule={handleDeleteAssetAliasRule}
          />
        )}

        {isEmergencyDirectoryOpen && (
          <EmergencyDirectoryModal
            isOpen={isEmergencyDirectoryOpen}
            onClose={() => setIsEmergencyDirectoryOpen(false)}
            contractors={contractors}
          />
        )}

        {isCommandPaletteOpen && (
          <CommandPaletteModal
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            assets={assets}
            ppmRegimes={ppmRegimes}
            documents={complianceDocuments}
            contractors={contractors}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            purchaseOrders={purchaseOrders}
            isDarkTheme={isDark}
            onToggleTheme={() => setTheme(isDark ? 'light' : 'dark')}
            onNavigateView={(view) => handleHeaderSetActiveView(view)}
            onOpenAssetPassport={handleOpenAssetPassport}
            onCompleteRegime={(asset, regime) =>
              handleOpenSinglePpmComplete(
                asset,
                regime.assignedTo || asset.assignedTo,
                undefined,
                undefined,
                regime
              )
            }
            onOpenContractorPassport={(contractor) => setViewingContractorPassport(contractor)}
            onOpenCalloutDetail={handleOpenCalloutDetail}
            onOpenNewAsset={handleOpenNewAssetModal}
            onOpenNewCallout={() => {
              setPreselectedAssetIdForCallout(undefined);
              setNewJobDefaultType(undefined);
              setNewJobInitialContext(null);
              setIsNewCalloutOpen(true);
            }}
            onOpenNewPo={() => handleOpenCreatePo()}
            onEditPo={handleOpenEditPo}
            onOpenEmergencyDirectory={handleOpenEmergencyDirectory}
          />
        )}

        {isActionInboxOpen && (
          <ActionInboxDrawer
            isOpen={isActionInboxOpen}
            onClose={() => setIsActionInboxOpen(false)}
            summary={actionInboxSummary}
            canApprovePo={canApprovePoForTriage}
            onApprovePo={handleApprovePoFromTriage}
            onInspectPo={(po) => {
              setIsActionInboxOpen(false);
              handleOpenEditPo(po);
            }}
            onOpenContractorReviewQueue={() => {
              setIsActionInboxOpen(false);
              setIsContractorReviewQueueOpen(true);
            }}
            onOpenReactiveJob={(job) => {
              setIsActionInboxOpen(false);
              handleNavigateRelationalEntity('reactive', job.id, job.referenceNumber);
            }}
            onCompletePpm={(asset, regime) => {
              setIsActionInboxOpen(false);
              handleOpenSinglePpmComplete(
                asset,
                regime?.assignedTo || asset.assignedTo,
                undefined,
                undefined,
                regime
              );
            }}
            onOpenAssetPassport={(asset) => {
              setIsActionInboxOpen(false);
              handleOpenAssetPassport(asset);
            }}
            onSendRenewalLink={(contractor) => {
              setIsActionInboxOpen(false);
              handleOpenShareComplianceLink(contractor);
            }}
            onOpenDocumentVault={() => {
              setIsActionInboxOpen(false);
              handleHeaderSetActiveView('document-vault');
            }}
            onCreateRestockPo={(prefill) => {
              setIsActionInboxOpen(false);
              handleOpenCreatePo(prefill);
            }}
            onMarkNotificationRead={handleMarkActionNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllActionNotificationsRead}
          />
        )}

        {deletingContractor && (
          <ContractorDeleteConfirmModal
            isOpen={Boolean(deletingContractor)}
            contractor={deletingContractor}
            onClose={() => setDeletingContractor(null)}
            onConfirmDelete={handleConfirmDeleteContractor}
            onConfirm={handleConfirmDeleteContractor}
            linkedAssetsCount={deletingContractorLinkedAssetsCount}
          />
        )}

        {isContractorImportModalOpen && (
          <ContractorImportModal
            isOpen={isContractorImportModalOpen}
            onClose={() => setIsContractorImportModalOpen(false)}
            existingContractors={contractors}
            onContractorsImported={handleContractorsImported}
          />
        )}

        {/* Cloud Database & Real-Time Sync Modal */}
        {isCloudSyncModalOpen && (
          <CloudSyncModal
            isOpen={isCloudSyncModalOpen}
            onClose={() => setIsCloudSyncModalOpen(false)}
            user={user}
            isAdmin={isAdmin}
            cloudSyncStatus={cloudSyncStatus}
            cloudAssetsCount={cloudAssetsCount}
            cloudContractorsCount={cloudContractorsCount}
            cloudPpmCount={cloudPpmCount}
            cloudCalloutsCount={cloudCalloutsCount}
            cloudPersonalJobsCount={cloudPersonalJobsCount}
            cloudChangeLogsCount={cloudChangeLogsCount}
            cloudUsersCount={cloudUsersCount}
            localAssetsCount={assets.length}
            localContractorsCount={contractors.length}
            localPpmCount={localPpmCount}
            lastCloudSyncTime={lastCloudSyncTime}
            errorMessage={cloudErrorMessage}
            assets={assets}
            contractors={contractors}
            callouts={linkedCallouts}
            personalJobs={personalJobs}
            changeLogs={sessionChanges}
            teamMembers={teamMembers}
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
            onPushCalloutsToCloud={handlePushCalloutsToCloud}
            onPullCalloutsFromCloud={handlePullCalloutsFromCloud}
            onPushPersonalJobsToCloud={handlePushPersonalJobsToCloud}
            onPullPersonalJobsFromCloud={handlePullPersonalJobsFromCloud}
            onPushChangeLogsToCloud={handlePushChangeLogsToCloud}
            onPullChangeLogsFromCloud={handlePullChangeLogsFromCloud}
            onPushUsersToCloud={handlePushUsersToCloud}
            onPullUsersFromCloud={handlePullUsersFromCloud}
            onRestoreSnapshot={handleRestoreSnapshot}
            onPurgeAll={handlePurgeAll}
          />
        )}

        {/* Unified Reactive & External Contractor Job Logging Drawer */}
        {isNewCalloutOpen && (
          <NewCalloutModal
            isOpen={isNewCalloutOpen}
            onClose={() => {
              setIsNewCalloutOpen(false);
              setPreselectedAssetIdForCallout(undefined);
              setNewJobDefaultType(undefined);
              setNewJobInitialContext(null);
              setEscalatingPersonalJobId(null);
            }}
            onSave={(callout) => {
              handleSaveCallout(callout);
              if (newJobInitialContext?.sourceReactiveJobId) {
                const srcJob = reactiveJobs.find(
                  (j) => j.id === newJobInitialContext.sourceReactiveJobId
                );
                if (srcJob) {
                  void markReactiveJobEscalated(
                    srcJob,
                    callout.id,
                    callout.referenceNumber,
                    currentEngineerActor,
                    { syncToCloud: !isDemoMode && Boolean(user) }
                  ).then((updatedJob) => {
                    applyLocalReactiveJobUpdate(updatedJob);
                  });
                }
              }
              if (escalatingPersonalJobId) {
                patchPersonalJobLinks(escalatingPersonalJobId, {
                  linkedCalloutId: callout.id,
                  linkedCalloutRef: callout.referenceNumber,
                  ...(callout.contractorId ? { linkedContractorId: callout.contractorId } : {}),
                  ...(callout.contractorName
                    ? { linkedContractorName: callout.contractorName }
                    : {}),
                });
                setEscalatingPersonalJobId(null);
              }
            }}
            onCreateReactiveJob={handleCreateReactiveJob}
            contractors={contractors}
            assets={assets}
            existingCallouts={linkedCallouts}
            teamMembers={teamMembers}
            complianceDocuments={complianceDocuments}
            enforceComplianceGate={commercialVisibilitySettings.enforceContractorComplianceGate !== false}
            isAdmin={isDemoMode || isAdmin}
            currentUser={currentIdentity}
            currentActor={currentEngineerActor}
            canAssignOthers={canManageJobs}
            sites={buildings}
            tenantId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            tenantSlug={tenantBranding.tenantSlug}
            preselectedAssetId={preselectedAssetIdForCallout}
            defaultAssignmentType={newJobDefaultType}
            initialDescription={newJobInitialContext?.description}
            initialSite={newJobInitialContext?.site}
            initialLocation={newJobInitialContext?.location}
            initialPriority={newJobInitialContext?.priority}
          />
        )}

        {calloutToUpdate && (
          <UpdateCalloutModal
            isOpen={Boolean(calloutToUpdate)}
            onClose={() => setCalloutToUpdate(null)}
            callout={calloutToUpdate}
            onSave={handleSaveCallout}
            teamMembers={teamMembers}
            currentUser={currentIdentity}
          />
        )}

        {viewingCalloutDetail && (
          <CalloutDetailModal
            isOpen={Boolean(viewingCalloutDetail)}
            onClose={() => {
              drawerStackCtrl.closeAll();
              setViewingCalloutDetail(null);
            }}
            callout={viewingCalloutDetail}
            linkedAsset={findAssetForCallout(viewingCalloutDetail, assets, { allowFallback: true })}
            onOpenAssetCard={(asset) =>
              handleNavigateRelationalEntity('asset', asset.id, asset.assetCode)
            }
            onOpenAssetMaintenanceLog={handleOpenAssetMaintenanceLog}
            onOpenUpdateModal={(c) => {
              setViewingCalloutDetail(null);
              setCalloutToUpdate(c);
            }}
            purchaseOrders={purchaseOrders}
            quotes={quotes}
            documents={complianceDocuments}
            relationalDataset={relationalDataset}
            tenantId={relationalTenantId}
            drawerStack={drawerStackCtrl.stack}
            onStackBack={handleDrawerStackBack}
            onStackJumpTo={handleDrawerStackJumpTo}
            onStackCloseAll={handleDrawerStackCloseAll}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onLinkRecord={handleLinkEntityRelation}
            onUnlinkRecord={handleUnlinkEntityRelation}
            canEditPurchaseOrders={isDemoMode || Boolean(user)}
            canApprovePurchaseOrders={isDemoMode || canManageJobs || isAdmin}
            onCreatePurchaseOrder={handleOpenCreatePo}
            onEditPurchaseOrder={(po) =>
              handleNavigateRelationalEntity('po', po.id, po.poNumber)
            }
            onDownloadPurchaseOrderPdf={handleDownloadPurchaseOrderPdf}
            onApprovePurchaseOrder={handleApprovePurchaseOrder}
            onCreateQuote={(seed) => {
              setEditingQuote(null);
              setRevisionBaseQuote(null);
              setQuoteEditorSeed(seed);
              setIsQuoteEditorOpen(true);
            }}
            onRequestContractorQuote={(callout) =>
              handleOpenRequestContractorRfq({
                title: `RFQ: ${callout.referenceNumber} — ${callout.defectDescription.slice(0, 72)}`,
                calloutId: callout.id,
                calloutRef: callout.referenceNumber,
                assetId: callout.assetId,
                assetCode: callout.assetCode,
                building: callout.building,
                contractorId: callout.contractorId,
                contractorName: callout.contractorName,
                defaultJobBrief: callout.defectDescription,
              })
            }
            onConvertQuoteToPo={(quote) => void handleConvertQuoteToPo(quote)}
            onOpenCustomerCommercialView={(scope) => setCustomerCommercialScope(scope)}
            onShareContractorLink={handleOpenShareLinkForCallout}
          />
        )}

        {/* PPM Schedule Detail Drawer (first-class relational entity drawer) */}
        {viewingPpmSchedule && (
          <PpmScheduleDetailDrawer
            isOpen={Boolean(viewingPpmSchedule)}
            ppm={viewingPpmSchedule}
            dataset={relationalDataset}
            tenantId={relationalTenantId}
            drawerStack={drawerStackCtrl.stack}
            onStackBack={handleDrawerStackBack}
            onStackJumpTo={handleDrawerStackJumpTo}
            onStackCloseAll={handleDrawerStackCloseAll}
            onClose={() => {
              drawerStackCtrl.closeAll();
              setViewingPpmSchedule(null);
            }}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onLinkRecord={handleLinkEntityRelation}
            onUnlinkRecord={handleUnlinkEntityRelation}
            onCompletePpm={(asset, ppm) =>
              handleOpenSinglePpmComplete(asset, ppm.assignedTo || asset.assignedTo, undefined, undefined, ppm)
            }
            onLogCalloutForPpm={(asset) => handleOpenNewCalloutForAsset(asset.id)}
            onCreatePoForPpm={handleOpenCreatePo}
          />
        )}

        {/* Stacked Reactive Breakdown Detail Drawer (when pivoted from Connected Records / Traceability Strip) */}
        {viewingStackReactiveJob && (
          <ReactiveJobDetailModal
            job={viewingStackReactiveJob}
            onClose={() => {
              drawerStackCtrl.closeAll();
              setViewingStackReactiveJob(null);
            }}
            teamMembers={teamMembers}
            assets={assets}
            documents={complianceDocuments}
            purchaseOrders={purchaseOrders}
            quotes={quotes}
            relationalDataset={relationalDataset}
            tenantId={relationalTenantId}
            drawerStack={drawerStackCtrl.stack}
            onStackBack={handleDrawerStackBack}
            onStackJumpTo={handleDrawerStackJumpTo}
            onStackCloseAll={handleDrawerStackCloseAll}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onLinkRecord={handleLinkEntityRelation}
            onUnlinkRecord={handleUnlinkEntityRelation}
            onUploadDocument={handleUploadComplianceDocument}
            onDeleteDocument={handleDeleteComplianceDocument}
            onCreatePurchaseOrder={handleOpenCreatePo}
            onEditPurchaseOrder={(po) =>
              handleNavigateRelationalEntity('po', po.id, po.poNumber)
            }
            onDownloadPurchaseOrderPdf={handleDownloadPurchaseOrderPdf}
            onApprovePurchaseOrder={handleApprovePurchaseOrder}
            onCreateQuote={(seed) => {
              setEditingQuote(null);
              setRevisionBaseQuote(null);
              setQuoteEditorSeed(seed);
              setIsQuoteEditorOpen(true);
            }}
            onRequestContractorQuote={(job) =>
              handleOpenRequestContractorRfq({
                title: `RFQ: ${job.referenceNumber} — ${job.description.slice(0, 80)}`,
                reactiveJobId: job.id,
                reactiveJobRef: job.referenceNumber,
                assetId: job.assetId,
                assetCode: job.assetCode,
                building: job.site,
                defaultJobBrief: job.description,
              })
            }
            onConvertQuoteToPo={(quote) => void handleConvertQuoteToPo(quote)}
            onOpenCustomerCommercialView={(scope) => setCustomerCommercialScope(scope)}
            currentActor={{
              uid: user?.uid || 'demo-user',
              name: currentIdentity || currentUserDisplayName || 'Estates Team',
            }}
            isAdmin={isDemoMode || isAdmin}
            canManageJobs={isDemoMode || canManageJobs || isAdmin}
            isDemoMode={isDemoMode}
            onAssign={handleAssignReactiveJob}
            onClaimAndStart={handleClaimAndStartReactiveJob}
            onStart={handleStartReactiveJob}
            onPause={handlePauseReactiveJob}
            onResume={handleResumeReactiveJob}
            onAddNote={handleAddReactiveJobNote}
            onAddClientUpdate={handleAddClientUpdateOnJob}
            onUpdateInternalNotes={handleUpdateInternalNotesOnJob}
            onUpdatePermitToWork={handleUpdatePermitToWorkOnJob}
            onComplete={handleCompleteReactiveJob}
            onReopen={handleReopenReactiveJob}
            onLinkAsset={async (job, asset) => {
              await handleLinkEntityRelation({
                sourceType: 'reactive',
                sourceId: job.id,
                targetType: 'asset',
                targetId: asset.id,
              });
            }}
            onOpenAsset={(assetCodeOrId) => {
              const found = resolveAssetFromFields(assets, assetCodeOrId, assetCodeOrId);
              if (found) {
                handleNavigateRelationalEntity('asset', found.id, found.assetCode);
              }
            }}
          />
        )}

        {/* Phase 3: Purchase Order & Job Costing Slide-Over Modal (stacked above Passports & Job Details) */}
        {isPurchaseOrderModalOpen && (
          <PurchaseOrderModal
            isOpen={isPurchaseOrderModalOpen}
            onClose={() => {
              drawerStackCtrl.closeAll();
              setIsPurchaseOrderModalOpen(false);
              setEditingPurchaseOrder(null);
              setPurchaseOrderPrefill(null);
            }}
            existingPo={editingPurchaseOrder}
            prefill={purchaseOrderPrefill}
            existingPurchaseOrders={purchaseOrders}
            quotes={quotes}
            commercialVisibilitySettings={commercialVisibilitySettings}
            costCodes={costCodes}
            assets={physicalAssetsOnly}
            contractors={contractors}
            buildings={buildings}
            documents={complianceDocuments}
            relationalDataset={relationalDataset}
            drawerStack={drawerStackCtrl.stack}
            onStackBack={handleDrawerStackBack}
            onStackJumpTo={handleDrawerStackJumpTo}
            onStackCloseAll={handleDrawerStackCloseAll}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            onOpenQuote={(quote) => {
              setEditingQuote(quote);
              setRevisionBaseQuote(null);
              setQuoteEditorSeed(null);
              setIsQuoteEditorOpen(true);
            }}
            onCompareRfqGroup={(rfqGroupId) => setComparingRfqGroupId(rfqGroupId)}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onLinkRecord={handleLinkEntityRelation}
            onUnlinkRecord={handleUnlinkEntityRelation}
            approvalThresholdGbp={poApprovalThresholdGbp}
            currentUserName={currentIdentity || currentUserDisplayName || 'Estates Team'}
            isAdminOrManager={isDemoMode || canManageJobs || isAdmin}
            orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            onSave={handleSavePurchaseOrder}
            onUploadDocument={handleUploadComplianceDocument}
            onDownloadPoPdf={handleDownloadPurchaseOrderPdf}
          />
        )}

        {/* Phase 4: Magic-Link Contractor Portal — Issue / Manage Link Modal */}
        {shareContractorTarget && (
          <ShareContractorLinkModal
            isOpen={Boolean(shareContractorTarget)}
            onClose={() => setShareContractorTarget(null)}
            target={shareContractorTarget}
            existingLinks={contractorLinks}
            companyName={activeCompanyDisplayName}
            orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            currentUserName={currentIdentity || currentUserDisplayName || 'Estates Team'}
            onCreateLink={handleCreateContractorLink}
            onRevokeLink={handleRevokeContractorLink}
            onPreviewPortal={(link) => {
              setShareContractorTarget(null);
              setPreviewContractorLink(link);
            }}
          />
        )}

        {/* Phase 4: Magic-Link Contractor Portal — Estates Review Queue & Active Links Manager */}
        {isContractorReviewQueueOpen && (
          <ContractorReviewQueueModal
            isOpen={isContractorReviewQueueOpen}
            onClose={() => setIsContractorReviewQueueOpen(false)}
            links={contractorLinks}
            submissions={contractorSubmissions}
            purchaseOrders={purchaseOrders}
            canReview={isDemoMode || canManageJobs || isAdmin}
            onAcceptSubmission={async (sub) => {
              await handleAcceptContractorSubmission(sub);
            }}
            onAcceptAndConvertQuoteToPo={handleAcceptAndConvertQuoteSubmission}
            onRejectSubmission={handleRejectContractorSubmission}
            onRevokeLink={handleRevokeContractorLink}
            onPreviewPortal={(link) => {
              setIsContractorReviewQueueOpen(false);
              setPreviewContractorLink(link);
            }}
          />
        )}

        {/* Commercial Quotes: Create / Edit / Version Slide-Over Drawer */}
        {isQuoteEditorOpen && (
          <QuoteEditorDrawer
            isOpen={isQuoteEditorOpen}
            onClose={() => {
              setIsQuoteEditorOpen(false);
              setEditingQuote(null);
              setRevisionBaseQuote(null);
              setQuoteEditorSeed(null);
            }}
            orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            currentUserName={currentIdentity || currentUserDisplayName || 'Estates Manager'}
            defaultClientMarkupPct={commercialVisibilitySettings.defaultClientMarkupPct}
            existingQuotes={quotes}
            purchaseOrders={purchaseOrders}
            visibilitySettings={commercialVisibilitySettings}
            editingQuote={editingQuote}
            revisionBaseQuote={revisionBaseQuote}
            seed={quoteEditorSeed}
            assets={assets}
            contractors={contractors}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            ppmRegimes={ppmRegimes}
            onNavigateEntity={handleNavigateRelationalEntity}
            onCompareRfqGroup={(rfqGroupId) => setComparingRfqGroupId(rfqGroupId)}
            onOpenPo={(po) => handleOpenEditPo(po)}
            onSaveQuote={async (quote, prev) => {
              await handleSaveQuote(quote, prev);
            }}
          />
        )}

        {/* Commercial Quotes: Multi-Bid Side-by-Side Comparison Drawer */}
        {comparingRfqGroupId && (
          <QuoteComparisonDrawer
            isOpen={Boolean(comparingRfqGroupId)}
            onClose={() => setComparingRfqGroupId(null)}
            orgId={isDemoMode ? DEMO_COMPANY_RECORD.id : activeCompanyId}
            rfqGroupId={comparingRfqGroupId}
            quotes={comparingRfqQuotes}
            contractors={contractors}
            documents={complianceDocuments}
            purchaseOrders={purchaseOrders}
            assets={assets}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            ppmRegimes={ppmRegimes}
            visibilitySettings={commercialVisibilitySettings}
            canAwardAndConvert={isDemoMode || canManageJobs || isAdmin}
            onConvertQuoteToPo={async (quote) => {
              await handleConvertQuoteToPo(quote);
            }}
            onRequestRevision={handleCustomerRequestRevision}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenPo={(po) => handleOpenEditPo(po)}
          />
        )}

        {/* Customer Commercial View Slide-Over Drawer (Asset / Site / Work Order Scoped) */}
        {customerCommercialScope && (
          <CustomerCommercialDrawer
            isOpen={Boolean(customerCommercialScope)}
            onClose={() => setCustomerCommercialScope(null)}
            companyName={activeCompanyDisplayName}
            scopeTitle={customerCommercialScope.title}
            quotes={customerCommercialQuotes}
            purchaseOrders={customerCommercialPurchaseOrders}
            visibilitySettings={commercialVisibilitySettings}
            canConfigureVisibility={isDemoMode || canManageJobs || isAdmin}
            canConvertToPo={isDemoMode || canManageJobs || isAdmin}
            onUpdateVisibilitySettings={handleUpdateCommercialVisibility}
            onCustomerApproveQuote={handleCustomerApproveQuote}
            onCustomerRequestRevision={handleCustomerRequestRevision}
            onConvertQuoteToPo={async (quote) => {
              await handleConvertQuoteToPo(quote);
            }}
            onOpenPo={(po) => {
              setCustomerCommercialScope(null);
              handleOpenEditPo(po);
            }}
          />
        )}

        {/* Phase 4: In-App Live Preview of the Isolated Public Contractor Portal */}
        {previewContractorLink && (
          <div className="fixed inset-0 z-[80] overflow-y-auto bg-slate-50">
            <ContractorMagicLinkPage
              token={previewContractorLink.token}
              previewLink={previewContractorLink}
              companyBranding={resolvedCompanyBranding}
              previewSubmissions={previewContractorSubmissions}
              onPreviewSubmitted={(sub) => {
                setContractorSubmissions((prev) => [sub, ...prev.filter((item) => item.id !== sub.id)]);
              }}
              onExitPreview={() => setPreviewContractorLink(null)}
            />
          </div>
        )}

        {/* Private Per-User Personal Job Modal */}
        {isPersonalJobModalOpen && (
          <PersonalJobModal
            isOpen={isPersonalJobModalOpen}
            onClose={() => {
              setIsPersonalJobModalOpen(false);
              setPersonalJobToEdit(null);
              setPersonalJobDefaultAssignMode(false);
              setPersonalJobDefaultAssigneeMemberId(null);
            }}
            onSave={handleSavePersonalJob}
            jobToEdit={personalJobToEdit}
            defaultStage={personalJobDefaultStage}
            assets={assets}
            buildings={buildings}
            currentUserDisplayName={currentUserDisplayName}
            canAssignToOthers={canManageJobs}
            teamMembers={teamMembers}
            currentUserUid={effectivePersonalJobsOwnerUid}
            currentMemberId={activePersonalJobsMemberId || currentEngineerActor.id}
            defaultAssignToOthers={personalJobDefaultAssignMode}
            defaultAssigneeMemberId={personalJobDefaultAssigneeMemberId}
            orgId={relationalTenantId}
            relationalDataset={relationalDataset}
            onNavigateEntity={handleNavigateRelationalEntity}
            onOpenConnectionMap={openConnectionMap}
            onEscalateToCallout={handleEscalatePersonalJobToCallout}
            onRaisePurchaseOrder={handleRaisePoFromPersonalJob}
          />
        )}

        {/* Interactive 10-Module Visual Connection Map Explorer */}
        {connectionMapTarget && (
          <VisualConnectionMapDrawer
            isOpen={Boolean(connectionMapTarget)}
            onClose={() => setConnectionMapTarget(null)}
            initialTarget={connectionMapTarget}
            dataset={relationalDataset}
            tenantId={relationalTenantId}
            canLinkRecords={isDemoMode || canManageJobs || isAdmin}
            onOpenEntityDrawer={(type, id, label) => {
              setConnectionMapTarget(null);
              handleNavigateRelationalEntity(type, id, label);
            }}
            onLinkRecord={handleLinkEntityRelation}
            onEscalatePersonalJobToCallout={handleEscalatePersonalJobToCallout}
            onRaisePoFromPersonalJob={handleRaisePoFromPersonalJob}
          />
        )}
      </Suspense>

      {/* Batch Delete Confirmation Drawer */}
      <SlideOverDrawer
        isOpen={isBatchDeleteConfirmOpen}
        onClose={() => setIsBatchDeleteConfirmOpen(false)}
        size="md"
        ariaLabel="Batch Delete Confirmation"
      >
        <header className="bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-semibold text-rose-400">
                PERMANENT REMOVAL · {selectedIds.length} SELECTED
              </div>
              <h3 className="text-base font-bold text-white tracking-tight leading-snug">
                Batch Delete Confirmation
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsBatchDeleteConfirmOpen(false)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <p className="text-xs text-slate-800 dark:text-slate-200 font-bold leading-relaxed">
            Are you sure you want to permanently delete <strong className="text-red-700 dark:text-rose-400">{selectedIds.length} selected assets</strong>?
          </p>

          <div className="bg-red-50 dark:bg-rose-950/50 border-2 border-red-200 dark:border-rose-800 rounded-lg p-3 text-xs text-red-900 dark:text-rose-200 font-medium">
            This will permanently remove all selected assets and their logged maintenance history from the CAFM register.
          </div>
        </div>

        <footer className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsBatchDeleteConfirmOpen(false)}
            className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 rounded-lg transition-colors uppercase cursor-pointer"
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
        </footer>
      </SlideOverDrawer>

      {/* Dual Sign-In Prompt Modal when attempting edits or clicking sign-in */}
      {isSignInPromptOpen && (
        <Suspense fallback={null}>
          <GoogleSignInPromptModal
            isOpen={isSignInPromptOpen}
            onClose={() => setIsSignInPromptOpen(false)}
            onSignIn={handleSignInWithGoogle}
            onSignInWithPin={handleSignInWithPin}
            onCreatePin={handleCreatePinWithUser}
            actionDescription={signInPromptAction}
            teamMembers={teamMembers}
            accessRevokedMessage={accessRevokedMessage}
            activeBranding={resolvedCompanyBranding}
          />
        </Suspense>
      )}

      {/* Interactive Guided Walkthrough (available in Live Demo and signed-in Help toolbar) */}
      {isDemoTourOpen && (
        <Suspense fallback={null}>
          <DemoGuidedTourCard
            isOpen={isDemoTourOpen}
            steps={DEMO_TOUR_STEPS}
            currentStepIndex={demoTourStepIndex}
            onSelectStep={handleSelectDemoTourStep}
            onNext={() => handleSelectDemoTourStep(demoTourStepIndex + 1)}
            onPrev={() => handleSelectDemoTourStep(demoTourStepIndex - 1)}
            onClose={() => setIsDemoTourOpen(false)}
            onTryAction={handleDemoTourTryAction}
            onOpenRequestAccess={() => setIsOnboardingWizardOpen(true)}
            isDemoMode={isDemoMode}
            companyName={activeCompany?.name || DEFAULT_COMPANY_NAME}
          />
        </Suspense>
      )}

      {/* Interactive Live Demo Conversion & Read-Only Modals */}
      {isDemoMode && Boolean(demoReadOnlyAction) && (
        <Suspense fallback={null}>
          <DemoReadOnlyModal
            isOpen={Boolean(demoReadOnlyAction)}
            attemptedAction={demoReadOnlyAction || 'modify JAM College demo data'}
            onClose={() => setDemoReadOnlyAction(null)}
            onRequestAccess={() => {
              setDemoReadOnlyAction(null);
              setIsOnboardingWizardOpen(true);
            }}
          />
        </Suspense>
      )}

      {isDemoMode && isOnboardingWizardOpen && (
        <Suspense fallback={null}>
          <CompanyOnboardingWizardModal
            isOpen={isOnboardingWizardOpen}
            onClose={() => setIsOnboardingWizardOpen(false)}
            onOpenInquiryFallback={() => setIsRequestAccessOpen(true)}
          />
        </Suspense>
      )}

      {isDemoMode && isRequestAccessOpen && (
        <Suspense fallback={null}>
          <RequestAccessModal
            isOpen={isRequestAccessOpen}
            onClose={() => setIsRequestAccessOpen(false)}
          />
        </Suspense>
      )}

      {/* Admin-Only Monthly Governor / Board Compliance Pack Studio & Live Presentation */}
      {canAccessBoardPack && isBoardPackOpen && (
        <Suspense fallback={null}>
          <BoardCompliancePackDrawer
            isOpen={isBoardPackOpen}
            onClose={() => setIsBoardPackOpen(false)}
            companyId={activeCompanyId}
            companyName={activeCompany?.name || DEFAULT_COMPANY_NAME}
            resolvedBranding={resolvedCompanyBranding}
            userDisplayName={currentUserDisplayName}
            buildings={buildings}
            assets={assets}
            ppmRegimes={ppmRegimes}
            callouts={linkedCallouts}
            reactiveJobs={effectiveReactiveJobs}
            documents={complianceDocuments}
            contractors={contractors}
            purchaseOrders={purchaseOrders}
            costCodes={costCodes}
            onLogReportActivity={handleLogBoardPackActivity}
          />
        </Suspense>
      )}

      {/* Embedded Engineer Mobile Workbench Overlay */}
      {isEngineerMobileOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950 overflow-y-auto">
          <Suspense fallback={<ViewLoadingFallback />}>
            <EngineerMobilePage
              embeddedContext={{
                activeCompany: activeCompany || {
                  id: activeCompanyId,
                  name: DEFAULT_COMPANY_NAME,
                  code: DEFAULT_COMPANY_CODE,
                  status: 'active',
                  createdAt: new Date(0).toISOString(),
                  createdBy: 'System',
                },
                currentActor: currentEngineerActor,
                jobs: effectiveReactiveJobs,
                documents: complianceDocuments,
                isDemoMode,
                onUploadDocument: handleUploadComplianceDocument,
                onClaimAndStart: handleClaimAndStartReactiveJob,
                onStartJob: handleStartReactiveJob,
                onPauseJob: handlePauseReactiveJob,
                onResumeJob: handleResumeReactiveJob,
                onAddNote: handleAddReactiveJobNote,
                onCompleteJob: handleCompleteReactiveJob,
                onOpenAsset: (assetCodeOrId) => {
                  const matched = assets.find(
                    (a) =>
                      a.id === assetCodeOrId ||
                      a.assetCode.toLowerCase() === assetCodeOrId.toLowerCase()
                  );
                  if (matched) {
                    setIsEngineerMobileOpen(false);
                    setViewingPassportAsset(matched);
                  }
                },
                onExitMobileMode: () => setIsEngineerMobileOpen(false),
              }}
            />
          </Suspense>
        </div>
      )}

      {/* Audit Guardrail: Void / Archive with Mandatory Reason (blocks hard-delete on verified statutory docs & approved POs) */}
      {voidArchivePrompt && (
        <div
          id="audit-guardrail-void-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-guardrail-modal-title"
          className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-xl max-w-md w-full p-5 text-[#111827]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div>
                  <h3
                    id="audit-guardrail-modal-title"
                    className="text-sm font-semibold text-[#111827]"
                  >
                    Audit Guardrail — Void / Archive Required
                  </h3>
                  <p className="text-xs text-[#6B7280] mt-0.5 truncate max-w-[300px]">
                    {voidArchivePrompt.recordTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVoidArchivePrompt(null)}
                className="p-1 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer"
                aria-label="Close audit guardrail dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 p-3 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs text-[#111827] leading-relaxed">
              {voidArchivePrompt.guardReason}
            </div>

            <div className="mt-4">
              <label
                htmlFor="audit-guardrail-reason-input"
                className="block text-xs font-medium text-[#111827] mb-1.5"
              >
                Mandatory Audit Reason (logged to immutable trail)
              </label>
              <textarea
                id="audit-guardrail-reason-input"
                rows={3}
                value={voidArchiveReasonInput}
                onChange={(e) => {
                  setVoidArchiveReasonInput(e.target.value);
                  if (voidArchiveError) setVoidArchiveError(null);
                }}
                placeholder="e.g. Superseded by revised contractor certificate ref CERT-2026-09 or duplicate PO raised in error"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#111827]"
              />
              {voidArchiveError && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{voidArchiveError}</p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidArchivePrompt(null)}
                disabled={isVoidArchiving}
                className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="audit-guardrail-confirm-btn"
                type="button"
                onClick={() => void handleConfirmVoidArchive()}
                disabled={isVoidArchiving}
                className="px-4 py-2 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {isVoidArchiving
                  ? 'Logging...'
                  : voidArchivePrompt.kind === 'purchase_order'
                  ? 'Void PO & Log Reason'
                  : 'Archive Record & Log Reason'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gemini AI Helpdesk Assistant (Docked in Sidebar on Desktop; floating launcher only on Standard Portal) */}
      <Suspense fallback={null}>
        <FloatingHelpdeskWidget
          currentView={activeView}
          userRole={helpdeskUserRole}
          isSignedIn={Boolean(user && !isDemoMode)}
          learnedQas={helpdeskLearnedQas}
          externalOpenSignal={floatingHelpdeskSignal}
          hideFloatingLauncher={!(rbacActor.baseRole === 'standard_user' && activeView === 'standard-portal')}
          onOpenFullHelpdesk={handleOpenHelpdeskSection}
          onNavigateToView={handleHeaderSetActiveView}
        />
      </Suspense>

    </div>
    </EntityPeekProvider>
  );
}
