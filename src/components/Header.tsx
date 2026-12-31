import React, { useState, useRef, useEffect } from 'react';
import { 
  Bell,
  Building2, 
  UploadCloud, 
  CloudDownload, 
  Download, 
  RotateCcw, 
  CheckSquare, 
  BookOpen, 
  TableProperties, 
  ShieldCheck, 
  FileText, 
  FileCheck2, 
  ChevronDown, 
  ArrowUpDown, 
  FileSpreadsheet, 
  Check, 
  CheckCircle2,
  QrCode, 
  Plus, 
  Copy, 
  Users, 
  PhoneCall,
  Cloud, 
  LogOut, 
  Database,
  Activity,
  CalendarRange,
  History,
  KeyRound,
  ClipboardCheck,
  ClipboardList,
  UserCog,
  Sun,
  Moon,
  Search,
  Compass,
  LayoutDashboard,
  Smartphone,
  AlertTriangle,
  ArrowRight,
  Wrench,
  SlidersHorizontal,
  ArrowLeftRight,
  Eye,
  Receipt,
  X,
  GitCommit,
  Network,
  Presentation,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { DEFAULT_COMPANY_ID } from '../utils/companyContext';
import { 
  formatCompanyMemberRoleLabel,
  getUserInitials, 
  getUserDisplayName, 
  getUserRoleLabel, 
  isPinUser,
  normalizeCompanyMemberRole,
} from '../utils/userAuth';
import { ThemeMode } from '../utils/theme';
import { CompanyRecord, ManagedTeamMember, PlatformAdminModuleId } from '../types';
import {
  NAV_SECTION_MAP,
  NavigationLayoutConfig,
  NavSectionId,
  createDefaultNavigationLayout,
  getNavSectionLabel,
  isNavSectionAvailable,
} from '../utils/navigationLayout';
import { canActorAccessNavSection, RbacActorContext } from '../utils/rbac';

interface HeaderProps {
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
  activeView: 'home' | 'connected-hub' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'reactive' | 'callouts' | 'audit-trail' | 'document-vault' | 'job-costing' | 'my-jobs' | 'board-presentations' | 'helpdesk' | 'data-hub' | 'changelog' | 'users' | 'companies' | 'customize-nav';
  setActiveView: (view: 'home' | 'connected-hub' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'reactive' | 'callouts' | 'audit-trail' | 'document-vault' | 'job-costing' | 'my-jobs' | 'board-presentations' | 'helpdesk' | 'data-hub' | 'changelog' | 'users' | 'companies' | 'customize-nav') => void;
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
  highlightedTourView?: 'home' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'reactive' | 'callouts' | 'audit-trail' | 'document-vault' | 'job-costing' | 'my-jobs' | 'data-hub' | 'customize-nav' | 'changelog' | null;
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
}

export const Header: React.FC<HeaderProps> = React.memo(({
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
  lastSaved,
  saveStatus = 'saved',
  currentMonthPpmCount = 0,
  contractorsCount = 0,
  documentVaultCount = 0,
  purchaseOrdersCount = 0,
  calloutsCount = 0,
  statutoryAssetsCount = 0,
  overdueAndSoonCount = 0,
  filteredAssetsCount = 0,
  totalAssetsCount = 0,
  activeCalloutsCount = 0,
  openReactiveCount = 0,
  personalJobsOpenCount = 0,
  isAdmin = false,
  isSuperAdmin = false,
  isRealSuperAdmin = false,
  impersonatedMember = null,
  teamMembers = [],
  currentUserDisplayName,
  onImpersonateUser,
  onExitImpersonation,
  userRoleLabel,
  teamMembersCount = 0,
  activeCompany,
  companies = [],
  onSwitchCompany,
  onReturnToSuperAdminDashboard,
  superAdminModule = 'overview',
  onSelectSuperAdminModule,
  user,
  cloudSyncStatus = 'disconnected',
  onOpenCloudSync,
  onSignIn,
  onSignOut,
  changeCount = 0,
  theme = 'system',
  onThemeChange,
  onRetryCloudSync,
  isDemoMode = false,
  onExitDemo,
  highlightedTourView = null,
  onOpenOccupantPortal,
  onOpenEngineerMobile,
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
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isCompanySwitcherOpen, setIsCompanySwitcherOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);
  const [isUserSwitcherOpen, setIsUserSwitcherOpen] = useState(false);
  const [companySearch, setCompanySearch] = useState('');
  const [userSwitchSearch, setUserSwitchSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const companySwitcherRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const quickCreateRef = useRef<HTMLDivElement>(null);
  const userSwitcherRef = useRef<HTMLDivElement>(null);

  const formattedSavedTime = lastSaved
    ? lastSaved.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Just now';

  const filteredCompanies = companySearch.trim()
    ? companies.filter((c) =>
        `${c.name} ${c.code}`.toLowerCase().includes(companySearch.trim().toLowerCase())
      )
    : companies;

  const activeSwitchableMembers = teamMembers.filter((m) => m.status !== 'suspended');
  const filteredSwitchableMembers = userSwitchSearch.trim()
    ? activeSwitchableMembers.filter((m) => {
        const roleLabel = formatCompanyMemberRoleLabel(normalizeCompanyMemberRole(m.role));
        return `${m.name} ${m.username} ${roleLabel} ${m.jobTitle || ''}`
          .toLowerCase()
          .includes(userSwitchSearch.trim().toLowerCase());
      })
    : activeSwitchableMembers;

  const getInitialsForLabel = (label: string): string => {
    const parts = label.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (companySwitcherRef.current && !companySwitcherRef.current.contains(event.target as Node)) {
        setIsCompanySwitcherOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setIsMoreMenuOpen(false);
      }
      if (quickCreateRef.current && !quickCreateRef.current.contains(event.target as Node)) {
        setIsQuickCreateOpen(false);
      }
      if (userSwitcherRef.current && !userSwitcherRef.current.contains(event.target as Node)) {
        setIsUserSwitcherOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsCompanySwitcherOpen(false);
        setIsMoreMenuOpen(false);
        setIsQuickCreateOpen(false);
        setIsUserSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const effectiveNavLayout = navigationLayout || createDefaultNavigationLayout();

  const isRbacAdmin = !rbacActor || rbacActor.baseRole === 'admin' || rbacActor.isSuperAdmin;

  const navAvailabilityCtx = {
    isAdmin,
    isManagerOrAdmin: isAdmin || isRbacAdmin || Boolean(onOpenBoardPack),
    isSuperAdmin,
    isDemoMode,
    hasUser: Boolean(user),
    hasOccupantPortal: Boolean(onOpenOccupantPortal),
    hasBoardPack: Boolean(onOpenBoardPack),
  };

  const visibleMainIds = effectiveNavLayout.main.filter(
    (id) =>
      isNavSectionAvailable(id, navAvailabilityCtx) &&
      (!rbacActor || canActorAccessNavSection(id, rbacActor))
  );
  const visibleDropdownIds = effectiveNavLayout.dropdown.filter(
    (id) =>
      isNavSectionAvailable(id, navAvailabilityCtx) &&
      (!rbacActor || canActorAccessNavSection(id, rbacActor))
  );

  const getSectionCount = (id: NavSectionId): number => {
    switch (id) {
      case 'reactive':
        return openReactiveCount;
      case 'document-vault':
        return documentVaultCount;
      case 'job-costing':
        return purchaseOrdersCount;
      case 'my-jobs':
        return personalJobsOpenCount;
      case 'contractors':
        return contractorsCount;
      case 'changelog':
        return changeCount ?? 0;
      case 'users':
        return teamMembersCount;
      case 'companies':
        return companies.length;
      default:
        return 0;
    }
  };

  const getSectionTooltip = (id: NavSectionId): string => {
    if (id === 'ppm-schedule') {
      return currentMonthPpmCount > 0
        ? `Rolling 12-Month PPM Schedule (${currentMonthPpmCount} due this month)`
        : 'Rolling 12-Month PPM Schedule grouped by linked servicing company';
    }
    return NAV_SECTION_MAP[id]?.description || '';
  };

  const renderSectionIcon = (id: NavSectionId, isActive: boolean, forDropdown = false): React.ReactNode => {
    const activeOrange = isActive
      ? 'text-orange-400'
      : 'text-slate-400';

    switch (id) {
      case 'home':
        return <LayoutDashboard className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : activeOrange}`} />;
      case 'connected-hub':
        return <Network className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : isActive ? 'text-indigo-300' : 'text-indigo-400'}`} />;
      case 'table':
        return <TableProperties className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : activeOrange}`} />;
      case 'ppm-schedule':
        return <CalendarRange className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : activeOrange}`} />;
      case 'reactive':
        return (
          <Wrench
            className={`w-3.5 h-3.5 shrink-0 ${
              forDropdown
                ? ''
                : isActive
                ? 'text-teal-300'
                : 'text-teal-400'
            }`}
          />
        );
      case 'audit-trail':
        return <ClipboardCheck className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-rose-400'}`} />;
      case 'document-vault':
        return <FileCheck2 className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-teal-400'}`} />;
      case 'job-costing':
        return <Receipt className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-emerald-400'}`} />;
      case 'my-jobs':
        return <ClipboardList className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : activeOrange}`} />;
      case 'risk-intelligence':
        return <Activity className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-cyan-400'}`} />;
      case 'contractors':
        return <Users className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-blue-400'}`} />;
      case 'occupant-portal':
        return <Smartphone className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-orange-400'}`} />;
      case 'board-presentations':
        return <Presentation className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-orange-400'}`} />;
      case 'helpdesk':
        return <BookOpen className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-orange-400'}`} />;
      case 'data-hub':
        return <Database className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-blue-400'}`} />;
      case 'changelog':
        return <History className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-blue-400'}`} />;
      case 'users':
        return <UserCog className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-emerald-400'}`} />;
      case 'companies':
        return <Building2 className={`w-3.5 h-3.5 shrink-0 ${forDropdown ? '' : 'text-indigo-400'}`} />;
    }
  };

  const getDropdownIconBgClass = (id: NavSectionId): string => {
    switch (id) {
      case 'connected-hub':
        return 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400';
      case 'reactive':
      case 'document-vault':
        return 'bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-400';
      case 'job-costing':
        return 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400';
      case 'audit-trail':
        return 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400';
      case 'risk-intelligence':
        return 'bg-cyan-50 dark:bg-cyan-950/70 text-cyan-700 dark:text-cyan-400';
      case 'contractors':
      case 'data-hub':
        return 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400';
      case 'changelog':
        return 'bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400';
      case 'users':
        return 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400';
      case 'companies':
        return 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400';
      case 'occupant-portal':
      case 'board-presentations':
      case 'helpdesk':
      case 'home':
      case 'table':
      case 'ppm-schedule':
        return 'bg-orange-50 dark:bg-orange-950/70 text-[#EA580C] dark:text-orange-400';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
    }
  };

  const handleSelectNavSection = (id: NavSectionId) => {
    setIsMoreMenuOpen(false);
    if (id === 'occupant-portal') {
      onOpenOccupantPortal?.('report');
      return;
    }
    setActiveView(id);
  };

  const activeDropdownId =
    activeView !== 'customize-nav' && visibleDropdownIds.includes(activeView as NavSectionId)
      ? (activeView as NavSectionId)
      : null;

  const isCustomizeNavActive = activeView === 'customize-nav';

  const activeMoreTriggerMeta: { label: string; icon: React.ReactNode } | null = isCustomizeNavActive
    ? {
        label: 'Customize Nav',
        icon: <SlidersHorizontal className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400 shrink-0" />,
      }
    : activeDropdownId
    ? {
        label: getNavSectionLabel(activeDropdownId, effectiveNavLayout.customLabels),
        icon: renderSectionIcon(activeDropdownId, true, false),
      }
    : null;

  const isTourHighlightingMore = Boolean(
    highlightedTourView &&
      (highlightedTourView === 'customize-nav' ||
        visibleDropdownIds.includes(highlightedTourView as NavSectionId))
  );

  return (
    <header className="bg-slate-900 dark:bg-[#020617] backdrop-blur-md border-b border-slate-800 dark:border-slate-800/90 sticky top-0 z-30 shadow-md shadow-slate-950/20 dark:shadow-black/50 transition-colors duration-150">
      <div className="max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-2.5 sm:py-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          
          {/* Brand & Context - Streamlined */}
          <div className="flex items-center justify-between lg:justify-start gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <img
                src={BRAND_ICON_SRC}
                alt={BRAND_NAME}
                className="h-9 w-9 rounded-lg object-contain p-0.5 shadow-2xs shrink-0 border border-slate-700 bg-white"
              />
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                  {BRAND_NAME}
                </h1>
                {user && isRealSuperAdmin && !isDemoMode && onSwitchCompany ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      id="header-super-admin-dashboard-btn"
                      type="button"
                      onClick={() => {
                        setIsCompanySwitcherOpen(false);
                        if (onReturnToSuperAdminDashboard) {
                          onReturnToSuperAdminDashboard();
                        } else {
                          setActiveView('companies');
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg border transition cursor-pointer whitespace-nowrap ${
                        activeView === 'companies'
                          ? 'bg-indigo-600 text-white border-indigo-400 shadow-2xs'
                          : 'bg-indigo-950/90 hover:bg-indigo-800 text-indigo-100 border-indigo-700/90'
                      }`}
                      title={
                        activeView === 'companies'
                          ? 'You are on the Super Admin Platform Control Dashboard'
                          : 'Exit company workspace and return to your Super Admin Platform Control Dashboard'
                      }
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span>
                        {activeView === 'companies'
                          ? 'Super Admin Dashboard'
                          : 'Exit to Super Admin'}
                      </span>
                    </button>

                    <div className="relative" ref={companySwitcherRef}>
                      <button
                        id="company-switcher-btn"
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsDropdownOpen(false);
                          setIsCompanySwitcherOpen((prev) => !prev);
                          setCompanySearch('');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-200 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 rounded-lg transition cursor-pointer max-w-[220px]"
                        title="Open or switch isolated company workspace (Super Admin)"
                      >
                        {activeView !== 'companies' && activeCompany?.id === DEFAULT_COMPANY_ID ? (
                          <img
                            src={BRAND_ICON_SRC}
                            alt=""
                            aria-hidden="true"
                            className="w-4 h-4 rounded-xs object-contain bg-white p-0.5 shrink-0"
                          />
                        ) : (
                          <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        )}
                        <span className="truncate">
                          {activeView === 'companies'
                            ? 'Open Company…'
                            : activeCompany?.name || 'Primary Workspace'}
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 text-blue-400 shrink-0 transition-transform ${isCompanySwitcherOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {isCompanySwitcherOpen && (
                        <div
                          id="company-switcher-menu"
                          className="absolute left-0 mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden"
                        >
                          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={companySearch}
                                onChange={(e) => setCompanySearch(e.target.value)}
                                placeholder="Open company workspace..."
                                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                              />
                            </div>
                          </div>

                          <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
                            {filteredCompanies.length === 0 ? (
                              <div className="px-3 py-3 text-center text-xs text-slate-500">
                                No companies found
                              </div>
                            ) : (
                              filteredCompanies.map((comp) => {
                                const isSelected =
                                  activeView !== 'companies' && comp.id === activeCompany?.id;
                                return (
                                  <button
                                    key={comp.id}
                                    type="button"
                                    onClick={() => {
                                      setIsCompanySwitcherOpen(false);
                                      onSwitchCompany(comp.id);
                                    }}
                                    className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
                                      isSelected
                                        ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 font-semibold'
                                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="truncate flex items-center gap-1.5">
                                        <span>{comp.name}</span>
                                        {comp.status === 'suspended' && (
                                          <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                                            Suspended
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                                        {comp.code}
                                      </div>
                                    </div>
                                    {isSelected && (
                                      <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>

                          <div className="p-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                            <button
                              type="button"
                              onClick={() => {
                                setIsCompanySwitcherOpen(false);
                                if (onReturnToSuperAdminDashboard) {
                                  onReturnToSuperAdminDashboard();
                                } else {
                                  setActiveView('companies');
                                }
                              }}
                              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>
                                {activeView === 'companies'
                                  ? 'Super Admin Platform Dashboard'
                                  : 'Exit Company → Super Admin Dashboard'}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : isDemoMode && activeCompany ? (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-200 bg-blue-950/70 border border-blue-800/80 rounded-lg max-w-[230px]"
                    title="JAM College Interactive Live Demo (Read-Only)"
                  >
                    <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">{activeCompany.name}</span>
                  </div>
                ) : user && activeCompany ? (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-200 bg-slate-800/90 border border-slate-700 rounded-lg max-w-[200px]"
                    title={`Isolated Company Workspace: ${activeCompany.name}`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">{activeCompany.name}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Status & Control Pills (hidden in Demo Mode) */}
            {!isDemoMode && (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Storage Saved Status */}
              <div 
                id="storage-saved-status-badge"
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  saveStatus === 'saving'
                    ? 'bg-blue-950/80 border-blue-800 text-blue-200'
                    : 'bg-slate-800/85 border-slate-700 text-slate-200'
                }`}
                title="Browser local storage is synchronized with every asset modification."
              >
                {saveStatus === 'saving' ? (
                  <>
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                    </span>
                    <span className="text-blue-200 font-medium text-[11px]">Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3 text-emerald-400 stroke-[2.5]" />
                    <span className="text-slate-200 text-[11px]">
                      Saved <span className="text-slate-400 font-normal">({formattedSavedTime})</span>
                    </span>
                  </>
                )}
              </div>

              {/* Cloud Real-Time Sync Status Pill */}
              <button
                id="cloud-sync-status-badge"
                type="button"
                onClick={onOpenCloudSync}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                  user && cloudSyncStatus === 'connected'
                    ? 'bg-emerald-950/70 border-emerald-800/80 text-emerald-200 hover:bg-emerald-900/60'
                    : cloudSyncStatus === 'syncing'
                    ? 'bg-blue-950/70 border-blue-800/80 text-blue-200 hover:bg-blue-900/60'
                    : cloudSyncStatus === 'quota_exceeded'
                    ? 'bg-amber-950/70 border-amber-800/80 text-amber-200 hover:bg-amber-900/60'
                    : cloudSyncStatus === 'error'
                    ? 'bg-rose-950/70 border-rose-800/80 text-rose-200 hover:bg-rose-900/60'
                    : 'bg-slate-800/85 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
                title="Click to view Firebase Cloud DB real-time sync status and controls"
              >
                <Cloud className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {user && cloudSyncStatus === 'connected' ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-emerald-400"></span>
                    <span className="text-emerald-200 font-medium">
                      Cloud Live {user ? `• ${getUserDisplayName(user)}` : ''}
                    </span>
                  </>
                ) : cloudSyncStatus === 'syncing' ? (
                  <>
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                    </span>
                    <span className="text-blue-200 font-medium">Syncing...</span>
                  </>
                ) : cloudSyncStatus === 'quota_exceeded' ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-amber-400"></span>
                    <span className="text-amber-200 font-bold">Local Mode (Quota Exceeded)</span>
                  </>
                ) : cloudSyncStatus === 'error' ? (
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-400"></span>
                    <span className="text-rose-200 font-medium">Sync Timeout</span>
                    {onRetryCloudSync && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRetryCloudSync();
                        }}
                        className="ml-1 px-1.5 py-0.5 rounded bg-rose-900/70 hover:bg-rose-800 text-[10px] font-bold text-rose-100 transition cursor-pointer"
                        title="Retry cloud connection"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <span className="h-2 w-2 rounded-full bg-amber-400"></span>
                    <span className="text-slate-300 font-medium">Cloud: Offline</span>
                  </>
                )}
              </button>
            </div>
            )}
          </div>

          {/* Controls & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* View Switcher: Super Admin Platform Mode vs Company Workspace Tabs */}
            {isRealSuperAdmin && !isDemoMode && activeView === 'companies' ? (
              <div className="header-nav-buttons bg-slate-950/70 dark:bg-slate-900/90 p-0.5 rounded-lg flex items-center gap-0.5 border border-indigo-700/60 text-xs font-medium text-slate-300">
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
                      ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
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
                      ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                  title="View Estates CAFM Software Release Change Log (Super User Only)"
                >
                  <GitCommit className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                  <span>Software Change Log</span>
                </button>
              </div>
            ) : (
            <div className="header-nav-buttons bg-slate-950/70 dark:bg-slate-900/90 p-0.5 rounded-lg flex items-center gap-0.5 border border-slate-700/80 dark:border-slate-800 text-xs font-medium text-slate-300">
              {visibleMainIds.map((id) => {
                const def = NAV_SECTION_MAP[id];
                const label = getNavSectionLabel(id, effectiveNavLayout.customLabels);
                const isActive = !def.isAction && activeView === id;
                const count = getSectionCount(id);
                const isTourHighlighted = highlightedTourView === id;

                const countChipClass =
                  id === 'reactive'
                    ? isActive
                      ? 'bg-teal-600 text-white'
                      : 'bg-teal-950/90 text-teal-300'
                    : isActive
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-800 text-slate-300';

                const activeBadgeOuterClass =
                  id === 'reactive'
                    ? 'bg-teal-400/20'
                    : 'bg-orange-400/20';

                const activeBadgeInnerClass =
                  id === 'reactive'
                    ? 'bg-teal-400'
                    : 'bg-orange-400';

                return (
                  <button
                    key={id}
                    id={def.buttonId}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelectNavSection(id)}
                    className={`header-nav-tab relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'header-nav-tab-active bg-slate-800 text-white shadow-xs ring-1 ring-slate-600/90 font-semibold'
                        : id === 'board-presentations'
                        ? 'text-orange-200 bg-orange-500/15 hover:bg-orange-500/25 hover:text-white ring-1 ring-orange-500/35 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/75'
                    } ${isTourHighlighted ? 'z-10 text-orange-400' : ''}`}
                    title={getSectionTooltip(id)}
                  >
                    {renderSectionIcon(id, isActive, false)}
                    <span>{label}</span>
                    {count > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold font-mono tabular-nums ${countChipClass}`}
                      >
                        {count}
                      </span>
                    )}
                    {isActive && (
                      <>
                        <span
                          aria-hidden="true"
                          className={`header-nav-active-badge inline-flex items-center justify-center w-2.5 h-2.5 rounded-full shrink-0 ${activeBadgeOuterClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${activeBadgeInnerClass}`} />
                        </span>
                        <span
                          aria-hidden="true"
                          className={`header-nav-active-bar pointer-events-none absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full ${activeBadgeInnerClass}`}
                        />
                      </>
                    )}
                  </button>
                );
              })}

              {/* Grouped More Dropdown (Customizable secondary sections + Customize Navigation link) */}
              {(isRbacAdmin || visibleDropdownIds.length > 0) && (
              <div className="relative" ref={moreMenuRef}>
                <button
                  id="view-more-menu-btn"
                  type="button"
                  aria-current={activeMoreTriggerMeta ? 'page' : undefined}
                  onClick={() => {
                    setIsDropdownOpen(false);
                    setIsCompanySwitcherOpen(false);
                    if (visibleDropdownIds.length === 0 && !isMoreMenuOpen && isRbacAdmin) {
                      setActiveView('customize-nav');
                      return;
                    }
                    setIsMoreMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={isMoreMenuOpen}
                  aria-haspopup="menu"
                  className={`header-nav-tab relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                    activeMoreTriggerMeta
                      ? 'header-nav-tab-active bg-slate-800 text-white shadow-xs ring-1 ring-slate-600/90 font-semibold'
                      : isMoreMenuOpen
                      ? 'bg-slate-800/90 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/75'
                  } ${isTourHighlightingMore ? 'z-10 text-orange-400' : ''}`}
                  title={
                    visibleDropdownIds.length > 0
                      ? 'Additional sections & Customize Navigation'
                      : 'Customize Navigation Bar'
                  }
                >
                  {activeMoreTriggerMeta ? (
                    <>
                      {activeMoreTriggerMeta.icon}
                      <span>{activeMoreTriggerMeta.label}</span>
                      <span
                        key={`more-badge-${activeView}`}
                        aria-hidden="true"
                        className="header-nav-active-badge inline-flex items-center justify-center w-2.5 h-2.5 rounded-full bg-orange-400/20 shrink-0"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                      </span>
                      <span
                        key={`more-bar-${activeView}`}
                        aria-hidden="true"
                        className="header-nav-active-bar pointer-events-none absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-orange-400"
                      />
                    </>
                  ) : visibleDropdownIds.length > 0 ? (
                    <span>More</span>
                  ) : (
                    <>
                      <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Customize</span>
                    </>
                  )}
                  {visibleDropdownIds.length > 0 && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                        isMoreMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>

                {isMoreMenuOpen && (
                  <div
                    id="view-more-menu"
                    role="menu"
                    aria-label="Additional workspace views"
                    className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 py-1.5 divide-y divide-slate-100 dark:divide-slate-800 animate-fadeIn text-slate-800 dark:text-slate-200"
                  >
                    <div className="px-1.5 py-1 max-h-[65vh] overflow-y-auto">
                      <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        <span>More Sections</span>
                        <span className="font-mono tabular-nums">{visibleDropdownIds.length}</span>
                      </div>

                      {visibleDropdownIds.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400">
                          All sections are currently pinned in your Main Bar.
                        </div>
                      ) : (
                        visibleDropdownIds.map((id) => {
                          const def = NAV_SECTION_MAP[id];
                          const label = getNavSectionLabel(id, effectiveNavLayout.customLabels);
                          const isActive = !def.isAction && activeView === id;
                          const count = getSectionCount(id);

                          return (
                            <button
                              key={id}
                              id={def.buttonId}
                              type="button"
                              role="menuitem"
                              onClick={() => handleSelectNavSection(id)}
                              className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-950 dark:text-blue-200'
                                  : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className={`p-1.5 rounded-md shrink-0 mt-0.5 ${getDropdownIconBgClass(id)}`}>
                                  {renderSectionIcon(id, isActive, true)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight truncate">
                                    {label}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                    {def.description}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {count > 0 && (
                                  <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                                    {count}
                                  </span>
                                )}
                                {isActive && (
                                  <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                                )}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>

                    {/* Pinned Customize Navigation Bar Entry Point (Admin only) */}
                    {isRbacAdmin && (
                    <div className="px-1.5 pt-1.5 pb-0.5">
                      <button
                        id="open-customize-nav-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setActiveView('customize-nav');
                        }}
                        className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                          isCustomizeNavActive
                            ? 'bg-orange-50 dark:bg-orange-950/50 text-orange-950 dark:text-orange-200'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                              Customize Navigation
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                              Drag &amp; drop tabs between Main Bar &amp; More menu
                            </div>
                          </div>
                        </div>
                        {isCustomizeNavActive && (
                          <Check className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400 shrink-0" />
                        )}
                      </button>
                    </div>
                    )}
                  </div>
                )}
              </div>
              )}
            </div>
            )}

            {/* Batch Edit, Complete PPM & Clone when items selected (Admin only) */}
            {selectedCount > 0 && isRbacAdmin && (
              <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg p-0.5">
                {onCompleteSelectedPpms && (
                  <button
                    id="header-complete-ppm-btn"
                    type="button"
                    onClick={onCompleteSelectedPpms}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                    title={`Mark PPM done for ${selectedCount} selected asset${selectedCount > 1 ? 's' : ''}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark PPM Done ({selectedCount})</span>
                  </button>
                )}

                {onCloneSelected && (
                  <button
                    id="header-clone-btn"
                    onClick={onCloneSelected}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-100 bg-emerald-900/80 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer"
                    title={`Duplicate & clone ${selectedCount} selected asset${selectedCount > 1 ? 's' : ''}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Clone ({selectedCount})</span>
                  </button>
                )}

                <button
                  id="batch-edit-btn"
                  onClick={onOpenBatchEdit}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors shadow-2xs cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Batch Edit ({selectedCount})</span>
                </button>
              </div>
            )}

            {/* Compact Global Cmd+K Command Palette Trigger */}
            {onOpenCommandPalette && (
              <button
                id="header-command-palette-btn"
                type="button"
                onClick={onOpenCommandPalette}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 border border-slate-700/90 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Quick Jump & Global Search (Cmd+K / Ctrl+K)"
                aria-label="Open global quick jump and search"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <kbd className="cafm-kbd text-slate-300 border-slate-600 bg-slate-900/90">⌘K</kbd>
              </button>
            )}

            {/* Engineer Mobile App Header Toggle */}
            {onOpenEngineerMobile && (
              <button
                id="header-engineer-mobile-btn"
                type="button"
                onClick={onOpenEngineerMobile}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-200 bg-teal-950/70 hover:bg-teal-900/70 border border-teal-800/80 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Open mobile-friendly Engineer Breakdown Console (saveable to phone)"
              >
                <Smartphone className="w-3.5 h-3.5 text-teal-400" />
                <span className="hidden xl:inline">Engineer Mobile</span>
                <span className="xl:hidden">Mobile</span>
              </button>
            )}

            {/* Primary Action: Unified + New Quick-Create Menu */}
            <div className="relative" ref={quickCreateRef}>
              <button
                id="header-quick-create-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setIsDropdownOpen(false);
                  setIsCompanySwitcherOpen(false);
                  setIsQuickCreateOpen((prev) => !prev);
                }}
                aria-expanded={isQuickCreateOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                title="Quick Create: Fault, Callout, PO, PPM Sign-Off, Certificate, or Asset"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>New</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-orange-100 transition-transform duration-150 ${
                    isQuickCreateOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isQuickCreateOpen && (
                <div
                  id="header-quick-create-menu"
                  role="menu"
                  aria-label="Quick create menu"
                  className="absolute right-0 mt-2 w-76 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 rounded-xl shadow-xl z-50 p-1.5 space-y-0.5 animate-fadeIn text-[#111827] dark:text-slate-200"
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-500">
                    Quick Create
                  </div>

                  {onOpenNewReactiveFault && (
                    <button
                      id="quick-create-reactive-btn"
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsQuickCreateOpen(false);
                        onOpenNewReactiveFault();
                      }}
                      className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5">
                        <Wrench className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white">
                          Log Reactive Fault
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                          Dispatch an in-house reactive breakdown job
                        </div>
                      </div>
                    </button>
                  )}

                  {onOpenNewCallout && (
                    <button
                      id="quick-create-callout-btn"
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsQuickCreateOpen(false);
                        onOpenNewCallout();
                      }}
                      className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="p-1.5 rounded-md bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5">
                        <PhoneCall className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white">
                          Raise Contractor Callout
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                          Escalate to an external specialist supplier
                        </div>
                      </div>
                    </button>
                  )}

                  {onOpenNewPurchaseOrder && (
                    <button
                      id="quick-create-po-btn"
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsQuickCreateOpen(false);
                        onOpenNewPurchaseOrder();
                      }}
                      className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="p-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
                        <Receipt className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white">
                          New Purchase Order
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                          Raise governed PO linked to asset &amp; cost code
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
                        setIsQuickCreateOpen(false);
                        onOpenQuickSignOffPpm();
                      }}
                      className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="p-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5">
                        <ClipboardCheck className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white">
                          Sign Off PPM
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                          Complete next overdue or due statutory check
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
                        setIsQuickCreateOpen(false);
                        onOpenQuickUploadCert();
                      }}
                      className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5">
                        <FileCheck2 className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white">
                          Upload Certificate
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                          File statutory cert, RAMS, or insurance PDF
                        </div>
                      </div>
                    </button>
                  )}

                  {isRbacAdmin && (
                    <button
                      id="new-asset-btn"
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsQuickCreateOpen(false);
                        onOpenNewAsset();
                      }}
                      className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="p-1.5 rounded-md bg-orange-50 dark:bg-orange-950/70 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5">
                        <TableProperties className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111827] dark:text-white">
                          New Plant Asset
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 leading-snug">
                          Register equipment with SFG20 &amp; QR passport
                        </div>
                      </div>
                    </button>
                  )}

                  {(onOpenNewPersonalJob || onOpenEmergencyDirectory) && (
                    <div className="pt-1 mt-1 border-t border-[#E5E7EB] dark:border-slate-800 space-y-0.5">
                      {onOpenNewPersonalJob && (
                        <button
                          id="quick-create-job-btn"
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsQuickCreateOpen(false);
                            onOpenNewPersonalJob();
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <ClipboardList className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                          <span className="text-xs font-medium text-[#111827] dark:text-slate-200">
                            Add Personal Job
                          </span>
                        </button>
                      )}
                      {onOpenEmergencyDirectory && (
                        <button
                          id="quick-create-emergency-btn"
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsQuickCreateOpen(false);
                            onOpenEmergencyDirectory();
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-blue-50/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                          <span className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                            Open 24/7 Emergency Directory
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Live Action Inbox Bell */}
            {onOpenActionInbox && (
              <button
                id="header-action-inbox-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setIsDropdownOpen(false);
                  setIsCompanySwitcherOpen(false);
                  setIsQuickCreateOpen(false);
                  onOpenActionInbox();
                }}
                className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/90 text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
                title={
                  actionInboxCount > 0
                    ? `Action Inbox (${actionInboxCount} pending item${actionInboxCount === 1 ? '' : 's'})`
                    : 'Action Inbox — All caught up'
                }
                aria-label={`Open Action Inbox${actionInboxCount > 0 ? ` (${actionInboxCount} pending)` : ''}`}
              >
                <Bell className="w-4 h-4" />
                {actionInboxCount > 0 && (
                  <span
                    id="header-action-inbox-badge"
                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center border border-slate-900 shadow-xs"
                  >
                    {actionInboxCount > 99 ? '99+' : actionInboxCount}
                  </span>
                )}
              </button>
            )}

            {/* Import / Export Wide 2-Column Data Menu */}
            <div className="relative" ref={dropdownRef}>
              <button
                id="import-export-dropdown-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setIsCompanySwitcherOpen(false);
                  setIsQuickCreateOpen(false);
                  setIsDropdownOpen(!isDropdownOpen);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0 border ${
                  activeView === 'data-hub' || isDropdownOpen
                    ? 'text-blue-200 bg-blue-950/80 border-blue-700'
                    : 'text-slate-200 bg-slate-800 hover:bg-slate-700 border-slate-700'
                }`}
                aria-expanded={isDropdownOpen}
                aria-haspopup="true"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                <span>Data</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Wide 2-Column Inline Data Menu */}
              {isDropdownOpen && (
                <div
                  id="import-export-menu"
                  className="absolute right-0 mt-2 w-[92vw] sm:w-[600px] lg:w-[670px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150 text-slate-800 dark:text-slate-200"
                  role="menu"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
                    {/* LEFT COLUMN: DATA INGESTION */}
                    <div className="p-3 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="px-2.5 py-1 flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Data Ingestion
                          </span>
                          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                            Smart Merge
                          </span>
                        </div>

                        <button
                          id="import-excel-btn"
                          type="button"
                          onClick={() => {
                            setIsDropdownOpen(false);
                            onOpenUpload();
                          }}
                          className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 text-xs rounded-lg hover:bg-blue-50/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          role="menuitem"
                        >
                          <div className="p-1.5 bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 rounded-md shrink-0 mt-0.5">
                            <UploadCloud className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              Import Asset Register
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              Column mapper · Upsert by Asset Code · Inline fixes
                            </div>
                          </div>
                        </button>

                        {onOpenPpmScheduleImport && (
                          <button
                            id="import-ppm-schedule-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onOpenPpmScheduleImport();
                            }}
                            className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 text-xs rounded-lg hover:bg-rose-50/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            role="menuitem"
                          >
                            <div className="p-1.5 bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 rounded-md shrink-0 mt-0.5">
                              <CalendarRange className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                Import PPM Schedule
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                                Update frequencies, due dates &amp; SFG20 intervals
                              </div>
                            </div>
                          </button>
                        )}

                        {onOpenContractorImport && (
                          <button
                            id="import-contractors-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onOpenContractorImport();
                            }}
                            className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 text-xs rounded-lg hover:bg-emerald-50/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            role="menuitem"
                          >
                            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-md shrink-0 mt-0.5">
                              <Users className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                Import Contractors
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                                Bulk upload vendor contacts, SLAs &amp; 24/7 hotlines
                              </div>
                            </div>
                          </button>
                        )}
                      </div>

                      {/* Quick CAFM Templates Strip */}
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 px-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                          CAFM Templates
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {onDownloadAssetTemplate && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsDropdownOpen(false);
                                  onDownloadAssetTemplate('xlsx');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Download className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>Asset .xlsx</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsDropdownOpen(false);
                                  onDownloadAssetTemplate('csv');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <FileText className="w-3 h-3 text-slate-500" />
                                <span>Asset .csv</span>
                              </button>
                            </>
                          )}
                          {onOpenDataHub && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsDropdownOpen(false);
                                onOpenDataHub('templates');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <span>All Templates</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: EXPORT & REPORTS */}
                    <div className="p-3 space-y-2.5">
                      <div className="px-2 py-0.5 flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Export &amp; Reports
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                          {selectedCount > 0
                            ? `${selectedCount} selected`
                            : `${filteredAssetsCount || totalAssetsCount} in view`}
                        </span>
                      </div>

                      {/* One-Click Compliance Packs */}
                      {(onExportStatutoryPack || onExportOverduePack) && (
                        <div className="grid grid-cols-2 gap-1.5 px-1">
                          {onExportStatutoryPack && (
                            <button
                              id="export-statutory-pack-btn"
                              type="button"
                              onClick={() => {
                                setIsDropdownOpen(false);
                                onExportStatutoryPack();
                              }}
                              className="text-left p-2 rounded-lg border border-rose-200/80 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                              role="menuitem"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <ShieldCheck className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400 shrink-0" />
                                <span className="text-xs font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                                  {statutoryAssetsCount}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 mt-1">
                                Statutory Pack
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                SFG20 Excel (.xlsx)
                              </div>
                            </button>
                          )}

                          {onExportOverduePack && (
                            <button
                              id="export-overdue-pack-btn"
                              type="button"
                              onClick={() => {
                                setIsDropdownOpen(false);
                                onExportOverduePack();
                              }}
                              className="text-left p-2 rounded-lg border border-amber-200/80 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/30 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                              role="menuitem"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                                <span className="text-xs font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                                  {overdueAndSoonCount}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 mt-1">
                                Overdue &amp; ≤30d
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                Exception Pack (.xlsx)
                              </div>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Asset Register & PPM Formats */}
                      <div className="space-y-0.5">
                        <div className="grid grid-cols-2 gap-1 px-1">
                          <button
                            id="export-excel-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onExport();
                            }}
                            className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            role="menuitem"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>Assets Excel</span>
                          </button>

                          <button
                            id="export-csv-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onExportCsv();
                            }}
                            className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            role="menuitem"
                          >
                            <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span>Assets CSV</span>
                          </button>

                          <button
                            id="export-pdf-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onExportPdf();
                            }}
                            className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            role="menuitem"
                          >
                            <FileCheck2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                            <span>PDF Audit</span>
                          </button>

                          {onExportPpmSchedule && (
                            <button
                              id="export-ppm-schedule-btn"
                              type="button"
                              onClick={() => {
                                setIsDropdownOpen(false);
                                onExportPpmSchedule();
                              }}
                              className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                              role="menuitem"
                            >
                              <CalendarRange className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span>52-Wk PPM</span>
                            </button>
                          )}
                        </div>

                        {onOpenBoardPack && (
                          <button
                            id="header-data-board-pack-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onOpenBoardPack();
                            }}
                            className="mt-1.5 w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-semibold text-orange-900 dark:text-orange-200 bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 dark:hover:bg-orange-900/60 border border-orange-200 dark:border-orange-800/80 rounded-lg transition-colors cursor-pointer"
                            role="menuitem"
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <Presentation className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                              <span className="truncate">Board Presentations</span>
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wide text-orange-700 dark:text-orange-300 shrink-0">
                              Deck + PDF
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Contractors & Callouts Direct Exports */}
                      {(onExportContractors || onExportCallouts) && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 px-1">
                          {onExportContractors && (
                            <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/60">
                              <div className="flex items-center gap-2 min-w-0">
                                <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                                  Contractors &amp; Suppliers
                                </span>
                                <span className="text-[10px] font-mono tabular-nums text-slate-400">
                                  {contractorsCount}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsDropdownOpen(false);
                                    onExportContractors('xlsx');
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded cursor-pointer"
                                >
                                  .xlsx
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsDropdownOpen(false);
                                    onExportContractors('csv');
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded cursor-pointer"
                                >
                                  .csv
                                </button>
                              </div>
                            </div>
                          )}

                          {onExportCallouts && (
                            <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/60">
                              <div className="flex items-center gap-2 min-w-0">
                                <PhoneCall className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                                  Contractor Callouts
                                </span>
                                <span className="text-[10px] font-mono tabular-nums text-slate-400">
                                  {calloutsCount}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsDropdownOpen(false);
                                    onExportCallouts('xlsx');
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded cursor-pointer"
                                >
                                  .xlsx
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsDropdownOpen(false);
                                    onExportCallouts('csv');
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded cursor-pointer"
                                >
                                  .csv
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* QR Stickers & Snapshots */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1 px-1 flex-wrap">
                        {onOpenQRStickerSheet && (
                          <button
                            id="export-qr-stickers-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onOpenQRStickerSheet();
                            }}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            role="menuitem"
                          >
                            <QrCode className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                            <span>QR Stickers</span>
                          </button>
                        )}

                        {!isDemoMode && onOpenCloudSync && (
                          <button
                            id="header-database-snapshots-btn"
                            type="button"
                            onClick={() => {
                              setIsDropdownOpen(false);
                              onOpenCloudSync();
                            }}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            role="menuitem"
                          >
                            <Database className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>Snapshots</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer Bar: Open Full Data Hub */}
                  {onOpenDataHub && (
                    <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Choose All / Filtered / Selected scope, templates &amp; audit packs
                      </span>
                      <button
                        id="open-full-data-hub-btn"
                        type="button"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onOpenDataHub('exports');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Open Full Data Hub</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Reference Guides Toolbar */}
            <div className="hidden sm:flex items-center bg-slate-800/90 border border-slate-700 rounded-lg p-0.5 text-xs font-medium text-slate-300">
              <button
                id="framework-guide-btn"
                onClick={onOpenFrameworkGuide}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-300 hover:text-white hover:bg-slate-700 rounded-md transition-all cursor-pointer"
                title="View CLOC & PLR Operational Framework and SFG20 Guidelines"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                <span>Standards</span>
              </button>

              {onOpenUserGuide && (
                <button
                  id="sop-guide-btn"
                  data-testid="sop-guide-btn"
                  type="button"
                  onClick={onOpenUserGuide}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-300 hover:text-white hover:bg-slate-700 rounded-md transition-all cursor-pointer"
                  title="Open Standard Operating Procedure (SOP) & Technical User Guide"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>SOP</span>
                </button>
              )}

              {onOpenGuidedTour && (
                <button
                  id="guided-tour-header-btn"
                  type="button"
                  onClick={onOpenGuidedTour}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                    isGuidedTourOpen
                      ? 'bg-[#EA580C] text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                  title="Launch interactive 6-step Guided Walkthrough"
                >
                  <Compass
                    className={`w-3.5 h-3.5 ${
                      isGuidedTourOpen ? 'text-white' : 'text-orange-400'
                    }`}
                  />
                  <span>Tour</span>
                </button>
              )}
            </div>

            {/* PWA Install Button (only renders when installable) */}
            <PWAInstallButton compact />

            {/* Theme Toggle */}
            {onThemeChange && (
              <button
                id="theme-toggle-btn"
                type="button"
                onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
                className="p-1.5 text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-200" />
                )}
              </button>
            )}

            {/* Restore Cloud Backup / Reset Defaults (hidden in Demo Mode) */}
            {!isDemoMode && (
              <button
                id="reset-defaults-btn"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-sky-200 hover:text-white bg-sky-950/70 hover:bg-sky-900/70 border border-sky-800/80 rounded-lg transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                title="Restore from Latest Online Cloud Backup (or Baseline Register)"
              >
                <CloudDownload className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden xl:inline">Restore Cloud Backup</span>
              </button>
            )}

            {/* User Account Profile & Dual Sign-in */}
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-700/80">
              {isDemoMode ? (
                <button
                  id="header-exit-demo-btn"
                  type="button"
                  onClick={onExitDemo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Exit Live Demo and return to Sign In"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-400" />
                  <span>Sign In</span>
                </button>
              ) : user ? (
                <div className="flex items-center gap-1.5">
                  <button
                    id="user-profile-btn"
                    type="button"
                    onClick={onOpenCloudSync}
                    className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                      impersonatedMember
                        ? 'bg-amber-950/75 hover:bg-amber-900/70 border-amber-700'
                        : 'bg-slate-800/90 hover:bg-slate-700/90 border-slate-700'
                    }`}
                    title={
                      impersonatedMember
                        ? `Testing as ${impersonatedMember.name} (${userRoleLabel || formatCompanyMemberRoleLabel(normalizeCompanyMemberRole(impersonatedMember.role))}) · Super Admin session active`
                        : `${currentUserDisplayName || getUserDisplayName(user)} (${userRoleLabel || getUserRoleLabel(user)}${user.email ? ' • ' + user.email : ''})`
                    }
                  >
                    {impersonatedMember ? (
                      <div className="w-5 h-5 rounded-full bg-amber-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                        {getInitialsForLabel(impersonatedMember.name)}
                      </div>
                    ) : user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={currentUserDisplayName || getUserDisplayName(user)}
                        className="w-5 h-5 rounded-full border border-slate-600 object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-blue-700 text-white text-[10px] font-black flex items-center justify-center">
                        {getUserInitials(user)}
                      </div>
                    )}
                    <div className="text-left hidden sm:block">
                      <span className={`text-xs font-bold block max-w-[130px] truncate leading-tight ${
                        impersonatedMember
                          ? 'text-amber-100'
                          : 'text-white'
                      }`}>
                        {impersonatedMember ? impersonatedMember.name : currentUserDisplayName || getUserDisplayName(user)}
                      </span>
                      <span className={`text-[9px] font-semibold block leading-tight ${
                        impersonatedMember
                          ? 'text-amber-300'
                          : isSuperAdmin || isAdmin
                          ? 'text-emerald-400'
                          : 'text-blue-300'
                      }`}>
                        {impersonatedMember
                          ? `Test: ${userRoleLabel || formatCompanyMemberRoleLabel(normalizeCompanyMemberRole(impersonatedMember.role))}`
                          : userRoleLabel || (isPinUser(user) ? 'Standard User' : getUserRoleLabel(user))}
                      </span>
                    </div>
                  </button>

                  {/* Super Admin Only: Switch User for Testing */}
                  {isRealSuperAdmin && onImpersonateUser && (
                    <div className="relative" ref={userSwitcherRef}>
                      <button
                        id="header-switch-user-btn"
                        type="button"
                        onClick={() => {
                          setIsUserSwitcherOpen((prev) => !prev);
                          setUserSwitchSearch('');
                        }}
                        aria-expanded={isUserSwitcherOpen}
                        aria-haspopup="menu"
                        className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          impersonatedMember
                            ? 'bg-amber-600 text-white border-amber-500 hover:bg-amber-700'
                            : isUserSwitcherOpen
                            ? 'bg-blue-700 text-white border-blue-600'
                            : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                        }`}
                        title={
                          impersonatedMember
                            ? `Testing as ${impersonatedMember.name} — Click to switch test user or return to Super Admin`
                            : 'Switch User (Super Admin Testing Mode)'
                        }
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden 2xl:inline">
                          {impersonatedMember ? 'Switch' : 'Test As'}
                        </span>
                      </button>

                      {isUserSwitcherOpen && (
                        <div
                          id="header-switch-user-menu"
                          role="menu"
                          className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden"
                        >
                          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                <Eye className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span>Switch User (Testing)</span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {activeCompany?.name || 'Current Workspace'} · {activeSwitchableMembers.length} active user{activeSwitchableMembers.length === 1 ? '' : 's'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsUserSwitcherOpen(false)}
                              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
                              aria-label="Close switch user menu"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {impersonatedMember && onExitImpersonation && (
                            <div className="p-2 bg-amber-50/90 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/80">
                              <button
                                id="header-exit-impersonation-btn"
                                type="button"
                                onClick={() => {
                                  onExitImpersonation();
                                  setIsUserSwitcherOpen(false);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">Return to Super Admin</span>
                                </span>
                                <span className="text-[10px] font-medium text-amber-100 shrink-0">
                                  {getUserDisplayName(user)}
                                </span>
                              </button>
                            </div>
                          )}

                          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={userSwitchSearch}
                                onChange={(e) => setUserSwitchSearch(e.target.value)}
                                placeholder="Filter by name, handle, or role..."
                                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                              />
                            </div>
                          </div>

                          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                            {filteredSwitchableMembers.length === 0 ? (
                              <div className="px-4 py-6 text-center">
                                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                  {activeSwitchableMembers.length === 0
                                    ? 'No company users found'
                                    : 'No users match your search'}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                  {activeSwitchableMembers.length === 0
                                    ? 'Add team members in the Users tab to test their roles.'
                                    : 'Try a different name, username, or role.'}
                                </p>
                              </div>
                            ) : (
                              filteredSwitchableMembers.map((member) => {
                                const normalizedRole = normalizeCompanyMemberRole(member.role);
                                const roleText = formatCompanyMemberRoleLabel(normalizedRole);
                                const isSelected = impersonatedMember?.id === member.id;
                                const roleTone =
                                  normalizedRole === 'company_admin'
                                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800'
                                    : normalizedRole === 'manager'
                                    ? 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800'
                                    : normalizedRole === 'engineer'
                                    ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800'
                                    : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

                                return (
                                  <button
                                    key={member.id}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      onImpersonateUser(member);
                                      setIsUserSwitcherOpen(false);
                                    }}
                                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                                      isSelected
                                        ? 'bg-amber-50 dark:bg-amber-950/40'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                        isSelected
                                          ? 'bg-amber-600 text-white'
                                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                      }`}>
                                        {getInitialsForLabel(member.name)}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                          {member.name}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                          @{member.username}
                                          {member.jobTitle ? ` · ${member.jobTitle}` : ''}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${roleTone}`}>
                                        {roleText}
                                      </span>
                                      {isSelected && (
                                        <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                      )}
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>

                          <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                            UI permissions &amp; engineer workflows mirror the selected user without signing you out.
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    id="header-signout-btn"
                    type="button"
                    onClick={onSignOut}
                    className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/60 rounded-lg transition-colors cursor-pointer"
                    title="Sign Out of CAFM Session"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  id="header-signin-btn"
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-blue-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all shadow-2xs hover:shadow-xs cursor-pointer active:scale-95"
                  title="Sign in with your 6-digit PIN as a Team Member or with Google for Admin access"
                >
                  <KeyRound className="w-3.5 h-3.5 text-blue-400" />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
});
Header.displayName = 'Header';
