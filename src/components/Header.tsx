import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Cloud,
  CloudDownload,
  Compass,
  Copy,
  Database,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitCommit,
  HelpCircle,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  PhoneCall,
  Plus,
  Presentation,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  UploadCloud,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import {
  formatCompanyMemberRoleLabel,
  getUserDisplayName,
  getUserInitials,
  getUserRoleLabel,
  isPinUser,
  normalizeCompanyMemberRole,
} from '../utils/userAuth';
import type { ThemeMode } from '../utils/theme';
import type { CompanyRecord, ManagedTeamMember, PlatformAdminModuleId } from '../types';
import type { NavigationLayoutConfig } from '../utils/navigationLayout';
import type { RbacActorContext } from '../utils/rbac';
import type { ResolvedWorkspaceBranding } from '../utils/companyBranding';
import { getTopBarPageMeta } from '../utils/sidebarNavigation';

export interface HeaderProps {
  onOpenNewAsset: () => void;
  onOpenUpload: () => void;
  onOpenPpmScheduleImport?: () => void;
  onOpenContractorImport?: () => void;
  onExport: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onOpenBoardPack?: () => void;
  onExportPpmSchedule?: () => void;
  onExportStatutoryPack?: () => void;
  onExportOverduePack?: () => void;
  onExportContractors?: (format: 'xlsx' | 'csv') => void;
  onExportCallouts?: (format: 'xlsx' | 'csv') => void;
  onDownloadAssetTemplate?: (format: 'xlsx' | 'csv') => void;
  onOpenDataHub?: (tab?: 'ingestion' | 'exports' | 'templates') => void;
  onOpenQRStickerSheet?: () => void;
  onReset: () => void;
  onOpenFrameworkGuide: () => void;
  onOpenUserGuide?: () => void;
  onOpenGuidedTour?: () => void;
  isGuidedTourOpen?: boolean;
  onOpenBatchEdit: () => void;
  onCloneSelected?: () => void;
  onCompleteSelectedPpms?: () => void;
  selectedCount: number;
  activeView:
    | 'home'
    | 'connected-hub'
    | 'table'
    | 'asset-360'
    | 'ppm-schedule'
    | 'risk-intelligence'
    | 'contractors'
    | 'reactive'
    | 'callouts'
    | 'engineer-workspace'
    | 'audit-trail'
    | 'document-vault'
    | 'job-costing'
    | 'my-jobs'
    | 'board-presentations'
    | 'helpdesk'
    | 'data-hub'
    | 'changelog'
    | 'users'
    | 'companies'
    | 'customize-nav';
  setActiveView: (
    view:
      | 'home'
      | 'connected-hub'
      | 'table'
      | 'ppm-schedule'
      | 'risk-intelligence'
      | 'contractors'
      | 'reactive'
      | 'callouts'
      | 'audit-trail'
      | 'document-vault'
      | 'job-costing'
      | 'my-jobs'
      | 'board-presentations'
      | 'helpdesk'
      | 'data-hub'
      | 'changelog'
      | 'users'
      | 'companies'
      | 'customize-nav'
  ) => void;
  navigationLayout?: NavigationLayoutConfig;
  lastSaved?: Date;
  saveStatus?: 'saved' | 'saving';
  currentMonthPpmCount?: number;
  contractorsCount?: number;
  documentVaultCount?: number;
  purchaseOrdersCount?: number;
  calloutsCount?: number;
  statutoryAssetsCount?: number;
  overdueAndSoonCount?: number;
  filteredAssetsCount?: number;
  totalAssetsCount?: number;
  activeCalloutsCount?: number;
  openReactiveCount?: number;
  personalJobsOpenCount?: number;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  isRealSuperAdmin?: boolean;
  impersonatedMember?: ManagedTeamMember | null;
  teamMembers?: ManagedTeamMember[];
  currentUserDisplayName?: string;
  onImpersonateUser?: (member: ManagedTeamMember) => void;
  onExitImpersonation?: () => void;
  userRoleLabel?: string;
  teamMembersCount?: number;
  activeCompany?: CompanyRecord | null;
  companies?: CompanyRecord[];
  onSwitchCompany?: (companyId: string) => void;
  onReturnToSuperAdminDashboard?: () => void;
  superAdminModule?: PlatformAdminModuleId;
  onSelectSuperAdminModule?: (module: PlatformAdminModuleId) => void;
  user?: User | null;
  cloudSyncStatus?: 'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded';
  onOpenCloudSync?: () => void;
  onSignIn?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  changeCount?: number;
  theme?: ThemeMode;
  onThemeChange?: (theme: ThemeMode) => void;
  onRetryCloudSync?: () => void;
  isDemoMode?: boolean;
  onExitDemo?: () => void;
  highlightedTourView?: string | null;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
  onOpenEngineerMobile?: () => void;
  onOpenNewReactiveFault?: () => void;
  onOpenNewCallout?: () => void;
  onOpenNewPurchaseOrder?: () => void;
  onOpenQuickSignOffPpm?: () => void;
  onOpenQuickUploadCert?: () => void;
  onOpenNewPersonalJob?: () => void;
  onOpenEmergencyDirectory?: () => void;
  onOpenCommandPalette?: () => void;
  actionInboxCount?: number;
  onOpenActionInbox?: () => void;
  rbacActor?: RbacActorContext;
  // Sidebar integration props
  onOpenMobileSidebar?: () => void;
  onOpenAiHelpdesk?: () => void;
  resolvedBranding?: ResolvedWorkspaceBranding;
}

export const Header: React.FC<HeaderProps> = React.memo(
  ({
    onOpenNewAsset,
    onOpenUpload,
    onOpenPpmScheduleImport,
    onOpenContractorImport,
    onExport,
    onExportCsv,
    onExportPdf,
    onOpenBoardPack,
    onExportPpmSchedule,
    onExportStatutoryPack,
    onExportOverduePack,
    onExportContractors,
    onExportCallouts,
    onDownloadAssetTemplate,
    onOpenDataHub,
    onOpenQRStickerSheet,
    onReset,
    onOpenFrameworkGuide,
    onOpenUserGuide,
    onOpenGuidedTour,
    isGuidedTourOpen = false,
    onOpenBatchEdit,
    onCloneSelected,
    onCompleteSelectedPpms,
    selectedCount,
    activeView,
    setActiveView,
    navigationLayout,
    currentMonthPpmCount = 0,
    contractorsCount = 0,
    documentVaultCount = 0,
    purchaseOrdersCount = 0,
    totalAssetsCount = 0,
    activeCalloutsCount = 0,
    openReactiveCount = 0,
    personalJobsOpenCount = 0,
    isAdmin = false,
    isRealSuperAdmin = false,
    impersonatedMember = null,
    teamMembers = [],
    currentUserDisplayName,
    onImpersonateUser,
    onExitImpersonation,
    userRoleLabel,
    superAdminModule,
    onSelectSuperAdminModule,
    user = null,
    cloudSyncStatus = 'disconnected',
    onOpenCloudSync,
    onSignIn,
    onSignOut,
    theme = 'light',
    onThemeChange,
    isDemoMode = false,
    onOpenNewReactiveFault,
    onOpenNewCallout,
    onOpenNewPurchaseOrder,
    onOpenQuickSignOffPpm,
    onOpenQuickUploadCert,
    onOpenNewPersonalJob,
    onOpenEmergencyDirectory,
    onOpenCommandPalette,
    actionInboxCount = 0,
    onOpenActionInbox,
    rbacActor,
    onOpenMobileSidebar,
    onOpenAiHelpdesk,
    resolvedBranding,
  }) => {
    const [openMenu, setOpenMenu] = useState<'create' | 'data' | 'help' | 'user' | null>(null);
    const [showImpersonateList, setShowImpersonateList] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const isEngineerRole = rbacActor?.baseRole === 'engineer';
    const isStandardUserRole = rbacActor?.baseRole === 'standard_user';
    const canSeeDataMenu = !isEngineerRole && !isStandardUserRole;

    const pageMeta = getTopBarPageMeta(activeView, navigationLayout, {
      totalAssetsCount,
      currentMonthPpmCount,
      openReactiveCount,
      activeCalloutsCount,
      documentVaultCount,
      contractorsCount,
      purchaseOrdersCount,
      personalJobsOpenCount,
    });

    const isDarkActive =
      theme === 'dark' ||
      (theme === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    useEffect(() => {
      if (!openMenu) return;
      const handleOutside = (e: MouseEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
          setOpenMenu(null);
          setShowImpersonateList(false);
        }
      };
      const handleEsc = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setOpenMenu(null);
          setShowImpersonateList(false);
        }
      };
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
      return () => {
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('keydown', handleEsc);
      };
    }, [openMenu]);

    const toggleMenu = (menu: 'create' | 'data' | 'help' | 'user') => {
      setOpenMenu((prev) => (prev === menu ? null : menu));
      setShowImpersonateList(false);
    };

    const closeAllMenus = () => {
      setOpenMenu(null);
      setShowImpersonateList(false);
    };

    const displayName =
      currentUserDisplayName || (user ? getUserDisplayName(user) : isDemoMode ? 'Demo Admin' : 'User');
    const roleLabel = userRoleLabel || (user ? getUserRoleLabel(user) : isDemoMode ? 'Live Sandbox' : '');
    const initials = impersonatedMember
      ? impersonatedMember.name
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase()
      : user
      ? getUserInitials(user)
      : 'AD';

    const syncLabel =
      cloudSyncStatus === 'connected'
        ? 'Cloud Synced'
        : cloudSyncStatus === 'syncing'
        ? 'Syncing...'
        : cloudSyncStatus === 'quota_exceeded'
        ? 'Quota Limit'
        : cloudSyncStatus === 'error'
        ? 'Sync Error'
        : 'Local Mode';

    return (
      <header
        ref={containerRef}
        id="app-top-utility-bar"
        className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-[#E5E7EB] dark:border-slate-800 text-[#111827] dark:text-slate-100 shrink-0"
      >
        <div className="h-full max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3">
          {/* Left: Mobile Menu + Current Page Title / Super Admin Console Switcher */}
          <div className="flex items-center gap-2.5 min-w-0">
            {onOpenMobileSidebar && (
              <button
                id="header-mobile-menu-btn"
                type="button"
                onClick={onOpenMobileSidebar}
                aria-label="Open navigation menu"
                className="lg:hidden w-9 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 flex items-center justify-center text-[#111827] dark:text-slate-200 transition cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}

            {isRealSuperAdmin && !isDemoMode && activeView === 'companies' ? (
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-xs">
                <button
                  id="header-superadmin-platform-btn"
                  type="button"
                  aria-current={superAdminModule !== 'software-changelog' ? 'page' : undefined}
                  onClick={() => {
                    if (superAdminModule === 'software-changelog') {
                      onSelectSuperAdminModule?.('overview');
                    }
                    setActiveView('companies');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition cursor-pointer whitespace-nowrap ${
                    superAdminModule !== 'software-changelog'
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white font-semibold shadow-2xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Platform Dashboard</span>
                </button>
                <button
                  id="header-superadmin-software-changelog-btn"
                  type="button"
                  aria-current={superAdminModule === 'software-changelog' ? 'page' : undefined}
                  onClick={() => {
                    onSelectSuperAdminModule?.('software-changelog');
                    setActiveView('companies');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition cursor-pointer whitespace-nowrap ${
                    superAdminModule === 'software-changelog'
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white font-semibold shadow-2xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                  }`}
                  title="View Estates CAFM Software Release Change Log (Super User Only)"
                >
                  <GitCommit className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>Software Change Log</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm sm:text-[15px] font-bold tracking-tight text-[#111827] dark:text-white truncate">
                  {pageMeta.title}
                </span>
                {pageMeta.countBadge && (
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[11px] font-mono font-semibold text-[#4B5563] dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {pageMeta.countBadge}
                  </span>
                )}
              </div>
            )}

            {/* Contextual Bulk Asset Selection Actions */}
            {selectedCount > 0 && activeView === 'table' && (
              <div className="hidden xl:flex items-center gap-1.5 pl-3 ml-1 border-l border-[#E5E7EB] dark:border-slate-700">
                <span className="text-[11px] font-mono font-semibold text-[#4B5563] dark:text-slate-300">
                  {selectedCount} selected
                </span>
                {onCompleteSelectedPpms && (
                  <button
                    id="header-complete-ppm-btn"
                    type="button"
                    onClick={onCompleteSelectedPpms}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete PPM</span>
                  </button>
                )}
                {onCloneSelected && (
                  <button
                    id="header-clone-btn"
                    type="button"
                    onClick={onCloneSelected}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] dark:text-slate-100 transition cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Clone</span>
                  </button>
                )}
                <button
                  id="batch-edit-btn"
                  type="button"
                  onClick={onOpenBatchEdit}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-[#111827] hover:bg-black text-white text-xs font-semibold transition cursor-pointer"
                >
                  <CheckSquare className="w-3 h-3" />
                  <span>Batch Edit</span>
                </button>
              </div>
            )}
          </div>

          {/* Right: Single-Row Calm Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Global Search (⌘K) */}
            {onOpenCommandPalette && (
              <button
                id="header-command-palette-btn"
                type="button"
                onClick={onOpenCommandPalette}
                title="Quick Jump Search across assets, faults, PPMs, contractors & POs (Ctrl/Cmd+K)"
                className="inline-flex items-center justify-between gap-2 h-9 px-2.5 sm:px-3 sm:w-48 md:w-56 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800/80 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-xs text-[#6B7280] dark:text-slate-400 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#6B7280] dark:text-slate-400 shrink-0" />
                  <span className="hidden sm:inline truncate">Search...</span>
                </span>
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-[10px] font-mono font-semibold text-[#6B7280] dark:text-slate-300">
                  ⌘K
                </kbd>
              </button>
            )}

            {/* Single Primary CTA: + New Quick Create */}
            {!isStandardUserRole && (
              <div className="relative">
                <button
                  id="header-quick-create-btn"
                  type="button"
                  onClick={() => toggleMenu('create')}
                  aria-expanded={openMenu === 'create'}
                  aria-haspopup="menu"
                  style={
                    resolvedBranding?.applyToSidebar && resolvedBranding.isCustomised
                      ? { backgroundColor: resolvedBranding.primaryColor }
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#111827] hover:opacity-95 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold shadow-2xs transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>New</span>
                  <ChevronDown
                    className={`w-3 h-3 opacity-80 transition-transform ${
                      openMenu === 'create' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'create' && (
                  <div
                    id="header-quick-create-menu"
                    role="menu"
                    className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl py-1.5 z-50 text-[#111827] dark:text-slate-100"
                  >
                    <div className="px-3 py-1.5 border-b border-[#E5E7EB] dark:border-slate-800">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                        Quick Create
                      </p>
                    </div>

                    {onOpenNewReactiveFault && (
                      <button
                        id="quick-create-reactive-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenNewReactiveFault();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <Wrench className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">Log Reactive Fault</div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            In-house breakdown ticket &amp; SLA timer
                          </div>
                        </div>
                      </button>
                    )}

                    {onOpenNewCallout && !isEngineerRole && (
                      <button
                        id="quick-create-callout-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenNewCallout();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <PhoneCall className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">Raise Contractor Callout</div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            Dispatch external vendor with SLA tracking
                          </div>
                        </div>
                      </button>
                    )}

                    {onOpenNewPurchaseOrder && !isEngineerRole && (
                      <button
                        id="quick-create-po-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenNewPurchaseOrder();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">New Purchase Order</div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            Raise governed PO with multi-asset split
                          </div>
                        </div>
                      </button>
                    )}

                    {onOpenQuickSignOffPpm && (
                      <button
                        id="quick-create-ppm-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenQuickSignOffPpm();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <ClipboardCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">Sign Off PPM</div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            Complete next due SFG20 schedule &amp; checklist
                          </div>
                        </div>
                      </button>
                    )}

                    {onOpenQuickUploadCert && (
                      <button
                        id="quick-create-cert-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenQuickUploadCert();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">Upload Certificate</div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            File CP12, EICR, LOLER, RAMS or insurance
                          </div>
                        </div>
                      </button>
                    )}

                    {!isEngineerRole && (
                      <button
                        id="new-asset-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAllMenus();
                          onOpenNewAsset();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-[#111827] dark:text-slate-200 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">New Plant Asset</div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            Register equipment with SFG20 &amp; QR tag
                          </div>
                        </div>
                      </button>
                    )}

                    {(onOpenNewPersonalJob || onOpenEmergencyDirectory) && (
                      <div className="mt-1 pt-1 border-t border-[#E5E7EB] dark:border-slate-800">
                        {onOpenNewPersonalJob && (
                          <button
                            id="quick-create-job-btn"
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              closeAllMenus();
                              onOpenNewPersonalJob();
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2 text-xs text-[#4B5563] dark:text-slate-300 transition cursor-pointer"
                          >
                            <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                            <span>Add Personal Job</span>
                          </button>
                        )}
                        {onOpenEmergencyDirectory && (
                          <button
                            id="quick-create-emergency-btn"
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              closeAllMenus();
                              onOpenEmergencyDirectory();
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-400 transition cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Open 24/7 Emergency Directory</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Live Action Inbox Bell */}
            {onOpenActionInbox && (
              <button
                id="header-action-inbox-btn"
                type="button"
                onClick={onOpenActionInbox}
                aria-label={`Open Action Inbox${actionInboxCount > 0 ? ` (${actionInboxCount} pending)` : ''}`}
                title="Action Inbox — approvals, overdue alerts & notifications"
                className="relative w-9 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-[#374151] dark:text-slate-200 flex items-center justify-center transition cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {actionInboxCount > 0 && (
                  <span
                    id="header-action-inbox-badge"
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-900 tabular-nums"
                  >
                    {actionInboxCount > 99 ? '99+' : actionInboxCount}
                  </span>
                )}
              </button>
            )}

            {/* Compact Data / Export / Import Dropdown */}
            {canSeeDataMenu && (
              <div className="relative hidden sm:block">
                <button
                  id="import-export-dropdown-btn"
                  type="button"
                  onClick={() => toggleMenu('data')}
                  aria-expanded={openMenu === 'data'}
                  title="Import spreadsheets, export audit packs, PDFs & QR stickers"
                  className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-xs font-medium text-[#374151] dark:text-slate-200 transition cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#6B7280] dark:text-slate-400" />
                  <span className="hidden md:inline">Data</span>
                  <ChevronDown
                    className={`w-3 h-3 text-[#6B7280] transition-transform ${
                      openMenu === 'data' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'data' && (
                  <div
                    id="import-export-menu"
                    className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl py-1.5 z-50 text-xs max-h-[80vh] overflow-y-auto"
                  >
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                      Import &amp; Ingestion
                    </div>
                    <button
                      id="import-excel-btn"
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onOpenUpload();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <UploadCloud className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Import Assets (Excel / CSV)</span>
                    </button>
                    {onOpenPpmScheduleImport && (
                      <button
                        id="import-ppm-schedule-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onOpenPpmScheduleImport();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Import PPM Schedule</span>
                      </button>
                    )}
                    {onOpenContractorImport && (
                      <button
                        id="import-contractors-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onOpenContractorImport();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Users className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Import Contractors</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-[#E5E7EB] dark:border-slate-800" />
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                      Compliance &amp; Exports
                    </div>
                    {onExportStatutoryPack && (
                      <button
                        id="export-statutory-pack-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onExportStatutoryPack();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Statutory Compliance Pack (.xlsx)</span>
                      </button>
                    )}
                    {onExportOverduePack && (
                      <button
                        id="export-overdue-pack-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onExportOverduePack();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Overdue &amp; 30-Day Due Pack (.xlsx)</span>
                      </button>
                    )}
                    <button
                      id="export-excel-btn"
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onExport();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#4B5563] shrink-0" />
                      <span>Export Asset Register (.xlsx)</span>
                    </button>
                    <button
                      id="export-csv-btn"
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onExportCsv();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[#4B5563] shrink-0" />
                      <span>Export Asset Register (.csv)</span>
                    </button>
                    <button
                      id="export-pdf-btn"
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onExportPdf();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Executive Summary PDF</span>
                    </button>
                    {onExportPpmSchedule && (
                      <button
                        id="export-ppm-schedule-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onExportPpmSchedule();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <CloudDownload className="w-4 h-4 text-[#4B5563] shrink-0" />
                        <span>Export 12-Month PPM Schedule</span>
                      </button>
                    )}
                    {onExportContractors && (
                      <button
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onExportContractors('xlsx');
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Users className="w-4 h-4 text-[#4B5563] shrink-0" />
                        <span>Export Contractors Directory (.xlsx)</span>
                      </button>
                    )}
                    {onExportCallouts && (
                      <button
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onExportCallouts('xlsx');
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <PhoneCall className="w-4 h-4 text-[#4B5563] shrink-0" />
                        <span>Export Callout History (.xlsx)</span>
                      </button>
                    )}
                    {onOpenBoardPack && (
                      <button
                        id="header-data-board-pack-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onOpenBoardPack();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Presentation className="w-4 h-4 text-orange-600 shrink-0" />
                        <span>Board Compliance Pack Studio</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-[#E5E7EB] dark:border-slate-800" />
                    {onOpenQRStickerSheet && (
                      <button
                        id="export-qr-stickers-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onOpenQRStickerSheet();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <QrCode className="w-4 h-4 text-[#4B5563] shrink-0" />
                        <span>Print QR Asset Sticker Sheet</span>
                      </button>
                    )}
                    {onDownloadAssetTemplate && (
                      <button
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onDownloadAssetTemplate('xlsx');
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-[#4B5563] shrink-0" />
                        <span>Download Blank Asset Template</span>
                      </button>
                    )}
                    {onOpenDataHub && (
                      <button
                        id="open-full-data-hub-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onOpenDataHub('exports');
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 font-semibold text-[#111827] dark:text-white cursor-pointer"
                      >
                        <Database className="w-4 h-4 shrink-0" />
                        <span>Open Full Data Hub</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Compact Help Menu (?) — Standards, SOP, Guided Tour, AI Helpdesk */}
            <div className="relative hidden sm:block">
              <button
                id="header-help-menu-btn"
                type="button"
                onClick={() => toggleMenu('help')}
                aria-expanded={openMenu === 'help'}
                aria-label="Help, Standards & Guides"
                title="SFG20 Standards, SOP Guide, Guided Tour & AI Helpdesk"
                className="w-9 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-[#374151] dark:text-slate-200 flex items-center justify-center transition cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              {openMenu === 'help' && (
                <div
                  id="header-help-menu"
                  className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl py-1.5 z-50 text-xs"
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                    Guidance &amp; Standards
                  </div>
                  {onOpenAiHelpdesk && (
                    <button
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onOpenAiHelpdesk();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-orange-600 shrink-0" />
                      <span>Ask AI Helpdesk Assistant</span>
                    </button>
                  )}
                  <button
                    id="framework-guide-btn"
                    type="button"
                    onClick={() => {
                      closeAllMenus();
                      onOpenFrameworkGuide();
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>SFG20 &amp; BSRIA Standards</span>
                  </button>
                  {onOpenUserGuide && (
                    <button
                      id="sop-guide-btn"
                      data-testid="sop-guide-btn"
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onOpenUserGuide();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Estates SOP &amp; User Guide</span>
                    </button>
                  )}
                  {onOpenGuidedTour && (
                    <button
                      id="guided-tour-header-btn"
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onOpenGuidedTour();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Compass className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{isGuidedTourOpen ? 'Hide Guided Tour' : 'Start Guided Tour'}</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-[#E5E7EB] dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      closeAllMenus();
                      setActiveView('helpdesk');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center gap-2.5 text-[#4B5563] dark:text-slate-300 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>Open Visual Helpdesk Manual</span>
                  </button>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            {onThemeChange && (
              <button
                id="theme-toggle-btn"
                type="button"
                onClick={() => onThemeChange(isDarkActive ? 'light' : 'dark')}
                aria-label={isDarkActive ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDarkActive ? 'Switch to light mode' : 'Switch to dark mode'}
                className="hidden sm:flex w-9 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-[#374151] dark:text-slate-200 items-center justify-center transition cursor-pointer"
              >
                {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}

            {/* User Avatar / Sign-In Menu */}
            {user ? (
              <div className="relative">
                <button
                  id="user-profile-btn"
                  type="button"
                  onClick={() => toggleMenu('user')}
                  aria-expanded={openMenu === 'user'}
                  title={`${displayName} (${roleLabel})`}
                  className={`inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-lg border transition cursor-pointer ${
                    impersonatedMember
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200'
                      : 'border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-[#111827] dark:text-slate-100'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-[#111827] dark:bg-slate-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                  <span className="hidden xl:inline text-xs font-semibold max-w-[110px] truncate">
                    {displayName}
                  </span>
                  <ChevronDown className="w-3 h-3 text-[#6B7280] shrink-0" />
                </button>

                {openMenu === 'user' && (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl py-2 z-50 text-xs">
                    <div className="px-3.5 py-2 border-b border-[#E5E7EB] dark:border-slate-800">
                      <div className="font-bold text-[#111827] dark:text-white truncate">
                        {displayName}
                      </div>
                      <div className="text-[11px] text-[#6B7280] dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                        {isPinUser(user) && <KeyRound className="w-3 h-3 shrink-0" />}
                        <span className="truncate">{roleLabel}</span>
                      </div>
                    </div>

                    {onOpenCloudSync && (
                      <button
                        id="cloud-sync-status-badge"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onOpenCloudSync();
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{syncLabel}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[#6B7280]">Status</span>
                      </button>
                    )}

                    {/* Super Admin Switch User Impersonation */}
                    {isRealSuperAdmin && onImpersonateUser && teamMembers.length > 0 && (
                      <div className="border-t border-[#E5E7EB] dark:border-slate-800 mt-1 pt-1">
                        <button
                          id="header-switch-user-btn"
                          type="button"
                          onClick={() => setShowImpersonateList((prev) => !prev)}
                          className="w-full px-3.5 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2 font-medium">
                            <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span>Switch User Preview</span>
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#6B7280] transition-transform ${
                              showImpersonateList ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {impersonatedMember && onExitImpersonation && (
                          <button
                            id="header-exit-impersonation-btn"
                            type="button"
                            onClick={() => {
                              closeAllMenus();
                              onExitImpersonation();
                            }}
                            className="w-full px-3.5 py-1.5 text-left text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 flex items-center gap-2 font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                            <span>Exit Impersonation ({impersonatedMember.name})</span>
                          </button>
                        )}

                        {showImpersonateList && (
                          <div
                            id="header-switch-user-menu"
                            className="max-h-44 overflow-y-auto bg-[#F8F9FA] dark:bg-slate-950 border-y border-[#E5E7EB] dark:border-slate-800 py-1"
                          >
                            {teamMembers.map((member) => {
                              const active = impersonatedMember?.id === member.id;
                              return (
                                <button
                                  key={member.id}
                                  type="button"
                                  onClick={() => {
                                    closeAllMenus();
                                    onImpersonateUser(member);
                                  }}
                                  className="w-full px-4 py-1.5 text-left hover:bg-white dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">{member.name}</div>
                                    <div className="text-[10px] text-[#6B7280]">
                                      {formatCompanyMemberRoleLabel(normalizeCompanyMemberRole(member.role))}
                                    </div>
                                  </div>
                                  {active && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="px-3.5 py-1.5 border-t border-[#E5E7EB] dark:border-slate-800 mt-1">
                      <PWAInstallButton />
                    </div>

                    {isAdmin && (
                      <button
                        id="reset-defaults-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          onReset();
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-700 dark:text-rose-400 flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>Reset Workspace Defaults</span>
                      </button>
                    )}

                    {onSignOut && (
                      <button
                        id="header-signout-btn"
                        type="button"
                        onClick={() => {
                          closeAllMenus();
                          void onSignOut();
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#F8F9FA] dark:hover:bg-slate-800 text-[#374151] dark:text-slate-200 flex items-center gap-2 border-t border-[#E5E7EB] dark:border-slate-800 mt-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              onSignIn && (
                <button
                  id="header-signin-btn"
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-white transition cursor-pointer whitespace-nowrap"
                >
                  <UserCog className="w-3.5 h-3.5 text-[#6B7280]" />
                  <span>Sign In</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>
    );
  }
);

Header.displayName = 'Header';
