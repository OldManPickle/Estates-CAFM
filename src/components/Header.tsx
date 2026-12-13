import React, { useState, useRef, useEffect } from 'react';
import { 
  Building2, 
  UploadCloud, 
  CloudDownload, 
  Download, 
  RotateCcw, 
  CheckSquare, 
  BookOpen, 
  TableProperties, 
  ShieldCheck, 
  Zap, 
  FileText, 
  FileCheck2, 
  ChevronDown, 
  ArrowUpDown, 
  FileSpreadsheet, 
  Check, 
  CheckCircle2,
  HardDrive, 
  QrCode, 
  Plus, 
  Copy, 
  Users, 
  PhoneCall,
  Cloud, 
  LogIn, 
  LogOut, 
  Database,
  Activity,
  CalendarRange,
  History,
  KeyRound,
  ClipboardList,
  UserCog,
  Sun,
  Moon,
  Search,
  Compass,
  LayoutDashboard,
  Smartphone
} from 'lucide-react';
import { User } from 'firebase/auth';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { DEFAULT_COMPANY_ID } from '../utils/companyContext';
import { 
  getUserInitials, 
  getUserDisplayName, 
  getUserRoleLabel, 
  isPinUser 
} from '../utils/userAuth';
import { ThemeMode } from '../utils/theme';
import { CompanyRecord } from '../types';

interface HeaderProps {
  onOpenNewAsset: () => void;
  onOpenUpload: () => void;
  onOpenPpmScheduleImport?: () => void;
  onOpenContractorImport?: () => void;
  onExport: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onExportPpmSchedule?: () => void;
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
  activeView: 'home' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'callouts' | 'my-jobs' | 'changelog' | 'users' | 'companies';
  setActiveView: (view: 'home' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'callouts' | 'my-jobs' | 'changelog' | 'users' | 'companies') => void;
  lastSaved?: Date;
  saveStatus?: 'saved' | 'saving';
  currentMonthPpmCount?: number;
  contractorsCount?: number;
  activeCalloutsCount?: number;
  personalJobsOpenCount?: number;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  userRoleLabel?: string;
  teamMembersCount?: number;
  activeCompany?: CompanyRecord | null;
  companies?: CompanyRecord[];
  onSwitchCompany?: (companyId: string) => void;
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
  highlightedTourView?: 'home' | 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'callouts' | 'my-jobs' | null;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
}

export const Header: React.FC<HeaderProps> = React.memo(({
  onOpenNewAsset,
  onOpenUpload,
  onOpenPpmScheduleImport,
  onOpenContractorImport,
  onExport,
  onExportCsv,
  onExportPdf,
  onExportPpmSchedule,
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
  lastSaved,
  saveStatus = 'saved',
  currentMonthPpmCount = 0,
  contractorsCount = 0,
  activeCalloutsCount = 0,
  personalJobsOpenCount = 0,
  isAdmin = false,
  isSuperAdmin = false,
  userRoleLabel,
  teamMembersCount = 0,
  activeCompany,
  companies = [],
  onSwitchCompany,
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
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isCompanySwitcherOpen, setIsCompanySwitcherOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [companySearch, setCompanySearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const companySwitcherRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const formattedSavedTime = lastSaved
    ? lastSaved.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Just now';

  const filteredCompanies = companySearch.trim()
    ? companies.filter((c) =>
        `${c.name} ${c.code}`.toLowerCase().includes(companySearch.trim().toLowerCase())
      )
    : companies;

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
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsCompanySwitcherOpen(false);
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const secondaryViewMeta: Record<
    'risk-intelligence' | 'contractors' | 'changelog' | 'users' | 'companies',
    { label: string; icon: React.ReactNode }
  > = {
    'risk-intelligence': {
      label: 'Risk & Compliance',
      icon: <Activity className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />,
    },
    contractors: {
      label: 'Contractors',
      icon: <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />,
    },
    changelog: {
      label: 'Change Log',
      icon: <History className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />,
    },
    users: {
      label: 'Users',
      icon: <UserCog className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />,
    },
    companies: {
      label: 'Companies',
      icon: <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />,
    },
  };

  const activeSecondaryMeta =
    activeView === 'risk-intelligence' ||
    activeView === 'contractors' ||
    activeView === 'changelog' ||
    activeView === 'users' ||
    activeView === 'companies'
      ? secondaryViewMeta[activeView]
      : null;

  const isTourHighlightingMore =
    highlightedTourView === 'risk-intelligence' || highlightedTourView === 'contractors';

  const handleSelectSecondaryView = (
    view: 'risk-intelligence' | 'contractors' | 'changelog' | 'users' | 'companies'
  ) => {
    setIsMoreMenuOpen(false);
    setActiveView(view);
  };

  return (
    <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 sticky top-0 z-30 shadow-2xs transition-colors duration-150">
      <div className="max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-2.5 sm:py-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          
          {/* Brand & Context - Streamlined */}
          <div className="flex items-center justify-between lg:justify-start gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <img
                src={BRAND_ICON_SRC}
                alt={BRAND_NAME}
                className="h-9 w-9 rounded-lg object-contain p-0.5 shadow-2xs shrink-0 border border-slate-200 dark:border-slate-700 bg-white"
              />
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  {BRAND_NAME}
                </h1>
                {user && isSuperAdmin && onSwitchCompany ? (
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
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg transition cursor-pointer max-w-[220px]"
                      title="Switch isolated company workspace (Super Admin)"
                    >
                      {activeCompany?.id === DEFAULT_COMPANY_ID ? (
                        <img
                          src={BRAND_ICON_SRC}
                          alt=""
                          aria-hidden="true"
                          className="w-4 h-4 rounded-xs object-contain bg-white p-0.5 shrink-0"
                        />
                      ) : (
                        <Building2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                      )}
                      <span className="truncate">{activeCompany?.name || 'Primary Workspace'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 transition-transform ${isCompanySwitcherOpen ? 'rotate-180' : ''}`} />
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
                              placeholder="Switch company workspace..."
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
                              const isSelected = comp.id === activeCompany?.id;
                              return (
                                <button
                                  key={comp.id}
                                  type="button"
                                  onClick={() => {
                                    setIsCompanySwitcherOpen(false);
                                    if (!isSelected) {
                                      onSwitchCompany(comp.id);
                                    }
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
                              setActiveView('companies');
                            }}
                            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>Manage Companies</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : isDemoMode && activeCompany ? (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg max-w-[230px]"
                    title="JAM College Interactive Live Demo (Read-Only)"
                  >
                    <Building2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                    <span className="truncate">{activeCompany.name}</span>
                  </div>
                ) : user && activeCompany ? (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg max-w-[200px]"
                    title={`Isolated Company Workspace: ${activeCompany.name}`}
                  >
                    <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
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
                    ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
                title="Browser local storage is synchronized with every asset modification."
              >
                {saveStatus === 'saving' ? (
                  <>
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                    </span>
                    <span className="text-blue-900 dark:text-blue-300 font-medium text-[11px]">Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                    <span className="text-slate-600 dark:text-slate-300 text-[11px]">
                      Saved <span className="text-slate-400 dark:text-slate-500 font-normal">({formattedSavedTime})</span>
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
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/60'
                    : cloudSyncStatus === 'syncing'
                    ? 'bg-blue-50/70 dark:bg-blue-950/70 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/60'
                    : cloudSyncStatus === 'quota_exceeded'
                    ? 'bg-amber-50/80 dark:bg-amber-950/70 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                    : cloudSyncStatus === 'error'
                    ? 'bg-red-50/70 dark:bg-rose-950/70 border-red-200 dark:border-rose-800 text-red-900 dark:text-rose-300 hover:bg-red-100/80 dark:hover:bg-rose-900/60'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
                title="Click to view Firebase Cloud DB real-time sync status and controls"
              >
                <Cloud className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                {user && cloudSyncStatus === 'connected' ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <span className="text-emerald-900 dark:text-emerald-300 font-medium">
                      Cloud Live {user ? `• ${getUserDisplayName(user)}` : ''}
                    </span>
                  </>
                ) : cloudSyncStatus === 'syncing' ? (
                  <>
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                    </span>
                    <span className="text-blue-900 dark:text-blue-300 font-medium">Syncing...</span>
                  </>
                ) : cloudSyncStatus === 'quota_exceeded' ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-amber-500"></span>
                    <span className="text-amber-900 dark:text-amber-300 font-bold">Local Mode (Quota Exceeded)</span>
                  </>
                ) : cloudSyncStatus === 'error' ? (
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-red-500"></span>
                    <span className="text-red-800 dark:text-rose-300 font-medium">Sync Timeout</span>
                    {onRetryCloudSync && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRetryCloudSync();
                        }}
                        className="ml-1 px-1.5 py-0.5 rounded bg-red-100 hover:bg-red-200 dark:bg-rose-900/60 dark:hover:bg-rose-800/80 text-[10px] font-bold text-red-800 dark:text-rose-200 transition cursor-pointer"
                        title="Retry cloud connection"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <span className="h-2 w-2 rounded-full bg-amber-500"></span>
                    <span className="text-slate-600 dark:text-slate-400 font-medium">Cloud: Offline</span>
                  </>
                )}
              </button>
            </div>
            )}
          </div>

          {/* Controls & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* View Switcher: Single-Vantage Home + Daily-Ops Tabs + Grouped More Menu */}
            <div className="bg-slate-100/90 dark:bg-slate-800/90 p-0.5 rounded-lg flex items-center gap-0.5 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300">
              <button
                id="view-home-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setActiveView('home');
                }}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeView === 'home'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Single-Vantage Estates Overview & Today's Priorities"
              >
                <LayoutDashboard
                  className={`w-3.5 h-3.5 shrink-0 ${
                    activeView === 'home'
                      ? 'text-[#EA580C] dark:text-orange-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span>Home</span>
              </button>

              <button
                id="view-table-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setActiveView('table');
                }}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeView === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                } ${highlightedTourView === 'table' ? 'z-10 text-[#EA580C] dark:text-orange-400' : ''}`}
                title="Equipment Asset Register & SFG20 Maintenance Tracker"
              >
                <TableProperties className={`w-3.5 h-3.5 shrink-0 ${activeView === 'table' ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                <span>Register</span>
              </button>

              <button
                id="view-ppm-schedule-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setActiveView('ppm-schedule');
                }}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeView === 'ppm-schedule'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                } ${highlightedTourView === 'ppm-schedule' ? 'z-10 text-[#EA580C] dark:text-orange-400' : ''}`}
                title={
                  currentMonthPpmCount > 0
                    ? `Rolling 12-Month PPM Schedule (${currentMonthPpmCount} due this month)`
                    : 'Rolling 12-Month PPM Schedule grouped by linked servicing company'
                }
              >
                <CalendarRange className={`w-3.5 h-3.5 shrink-0 ${activeView === 'ppm-schedule' ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                <span>PPM Schedule</span>
              </button>

              <button
                id="view-callouts-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setActiveView('callouts');
                }}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeView === 'callouts'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                } ${highlightedTourView === 'callouts' ? 'z-10 text-[#EA580C] dark:text-orange-400' : ''}`}
                title="Reactive Maintenance Callout Log & Ongoing Defect Tracking"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Callouts</span>
                {activeCalloutsCount !== undefined && activeCalloutsCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-bold font-mono tabular-nums ${
                      activeView === 'callouts'
                        ? 'bg-rose-500 text-white'
                        : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {activeCalloutsCount}
                  </span>
                )}
              </button>

              <button
                id="view-my-jobs-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setActiveView('my-jobs');
                }}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeView === 'my-jobs'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                } ${highlightedTourView === 'my-jobs' ? 'z-10 text-[#EA580C] dark:text-orange-400' : ''}`}
                title="Private Personal Job Tracker (Aware, Started, Ongoing, Completed)"
              >
                <ClipboardList className={`w-3.5 h-3.5 shrink-0 ${activeView === 'my-jobs' ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                <span>My Jobs</span>
                {personalJobsOpenCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-semibold font-mono tabular-nums ${
                      activeView === 'my-jobs'
                        ? 'bg-slate-900 dark:bg-slate-700 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {personalJobsOpenCount}
                  </span>
                )}
              </button>

              {/* Grouped More Dropdown (Risk & Compliance, Contractors, Change Log, Users, Companies) */}
              <div className="relative" ref={moreMenuRef}>
                <button
                  id="view-more-menu-btn"
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    setIsCompanySwitcherOpen(false);
                    setIsMoreMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={isMoreMenuOpen}
                  aria-haspopup="menu"
                  className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
                    activeSecondaryMeta
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs font-semibold'
                      : isMoreMenuOpen
                      ? 'bg-white/75 dark:bg-slate-900/75 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  } ${isTourHighlightingMore ? 'z-10 text-[#EA580C] dark:text-orange-400' : ''}`}
                  title="Risk & Compliance, Contractors, Change Log & Administration"
                >
                  {activeSecondaryMeta ? (
                    <>
                      {activeSecondaryMeta.icon}
                      <span>{activeSecondaryMeta.label}</span>
                    </>
                  ) : (
                    <span>More</span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                      isMoreMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isMoreMenuOpen && (
                  <div
                    id="view-more-menu"
                    role="menu"
                    aria-label="Additional workspace views"
                    className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 py-1.5 divide-y divide-slate-100 dark:divide-slate-800 animate-fadeIn text-slate-800 dark:text-slate-200"
                  >
                    {/* Section 1: Compliance & Suppliers */}
                    <div className="px-1.5 py-1">
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Compliance &amp; Suppliers
                      </div>

                      <button
                        id="view-risk-intelligence-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectSecondaryView('risk-intelligence')}
                        className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                          activeView === 'risk-intelligence'
                            ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-950 dark:text-blue-200'
                            : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-md bg-cyan-50 dark:bg-cyan-950/70 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5">
                            <Activity className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                              Risk &amp; Compliance
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                              Estate Compliance &amp; Risk Intelligence, BSRIA matrix &amp; SFG20 analytics
                            </div>
                          </div>
                        </div>
                        {activeView === 'risk-intelligence' && (
                          <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                        )}
                      </button>

                      <button
                        id="view-contractors-btn"
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectSecondaryView('contractors')}
                        className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                          activeView === 'contractors'
                            ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-950 dark:text-blue-200'
                            : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5">
                            <Users className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                              Contractors
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                              Servicing vendor directory &amp; SLA contacts
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {contractorsCount > 0 && (
                            <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                              {contractorsCount}
                            </span>
                          )}
                          {activeView === 'contractors' && (
                            <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                          )}
                        </div>
                      </button>

                      {onOpenOccupantPortal && (
                        <button
                          id="view-occupant-portal-btn"
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            onOpenOccupantPortal('report');
                          }}
                          className="w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="p-1.5 rounded-md bg-orange-50 dark:bg-orange-950/70 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5">
                              <Smartphone className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                Occupant Fault Portal
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                Public QR fault intake (/report) &amp; live tracker (/track)
                              </div>
                            </div>
                          </div>
                        </button>
                      )}
                    </div>

                    {/* Section 2: Governance & Administration (signed-in only) */}
                    {!isDemoMode && (
                      <div className="px-1.5 py-1">
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Governance &amp; Admin
                        </div>

                        <button
                          id="view-changelog-btn"
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelectSecondaryView('changelog')}
                          className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                            activeView === 'changelog'
                              ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-950 dark:text-blue-200'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5">
                              <History className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                Change Log
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                CAFM audit history &amp; activity stream
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {changeCount !== undefined && changeCount > 0 && (
                              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                                {changeCount}
                              </span>
                            )}
                            {activeView === 'changelog' && (
                              <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                            )}
                          </div>
                        </button>

                        {isAdmin && (
                          <button
                            id="view-admin-users-btn"
                            type="button"
                            role="menuitem"
                            onClick={() => handleSelectSecondaryView('users')}
                            className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                              activeView === 'users'
                                ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-950 dark:text-blue-200'
                                : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="p-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5">
                                <UserCog className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                  Users
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                  Team members &amp; portal access roles
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {teamMembersCount > 0 && (
                                <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                                  {teamMembersCount}
                                </span>
                              )}
                              {activeView === 'users' && (
                                <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                              )}
                            </div>
                          </button>
                        )}

                        {user && isSuperAdmin && (
                          <button
                            id="view-superadmin-companies-btn"
                            type="button"
                            role="menuitem"
                            onClick={() => handleSelectSecondaryView('companies')}
                            className={`w-full text-left flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                              activeView === 'companies'
                                ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-950 dark:text-blue-200'
                                : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="p-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5">
                                <Building2 className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                  Companies
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                  Multi-company workspaces &amp; access codes
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {companies.length > 0 && (
                                <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                                  {companies.length}
                                </span>
                              )}
                              {activeView === 'companies' && (
                                <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                              )}
                            </div>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Batch Edit, Complete PPM & Clone when items selected */}
            {selectedCount > 0 && (
              <div className="flex items-center gap-1.5 bg-blue-50/70 dark:bg-slate-800 border border-blue-200/80 dark:border-slate-700 rounded-lg p-0.5">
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-md transition-colors cursor-pointer"
                    title={`Duplicate & clone ${selectedCount} selected asset${selectedCount > 1 ? 's' : ''}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Clone ({selectedCount})</span>
                  </button>
                )}

                <button
                  id="batch-edit-btn"
                  onClick={onOpenBatchEdit}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors shadow-2xs cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Batch Edit ({selectedCount})</span>
                </button>
              </div>
            )}

            {/* Primary Action: New Asset */}
            <button
              id="new-asset-btn"
              type="button"
              onClick={onOpenNewAsset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title="Open window to register a new CAFM equipment asset"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>New Asset</span>
            </button>

            {/* Import / Export Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                id="import-export-dropdown-btn"
                type="button"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  setIsCompanySwitcherOpen(false);
                  setIsDropdownOpen(!isDropdownOpen);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                aria-expanded={isDropdownOpen}
                aria-haspopup="true"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Data</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-400 transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown Menu Popup */}
              {isDropdownOpen && (
                <div
                  id="import-export-menu"
                  className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 py-1.5 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in slide-in-from-top-1 duration-150 text-slate-800 dark:text-slate-200"
                  role="menu"
                >
                  {/* Import Section */}
                  <div className="px-1 py-1">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Data Ingestion
                    </div>
                    <button
                      id="import-excel-btn"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        onOpenUpload();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-900 dark:hover:text-blue-300 rounded-lg transition-colors cursor-pointer"
                      role="menuitem"
                    >
                      <div className="p-1.5 bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 rounded">
                        <UploadCloud className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">Import Asset Register</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">Upload Excel (.xlsx) register</div>
                      </div>
                    </button>

                    {onOpenPpmScheduleImport && (
                      <button
                        id="import-ppm-schedule-btn"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onOpenPpmScheduleImport();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-slate-800 hover:text-rose-950 dark:hover:text-rose-300 rounded-lg transition-colors cursor-pointer"
                        role="menuitem"
                      >
                        <div className="p-1.5 bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 rounded">
                          <CalendarRange className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <span>Import PPM Schedule</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">SFG20</span>
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">Update frequencies, due dates &amp; service schedules</div>
                        </div>
                      </button>
                    )}

                    {onOpenContractorImport && (
                      <button
                        id="import-contractors-btn"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onOpenContractorImport();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-950 dark:hover:text-emerald-300 rounded-lg transition-colors cursor-pointer"
                        role="menuitem"
                      >
                        <div className="p-1.5 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 rounded">
                          <Users className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <span>Import Contractors</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">CAFM</span>
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">Upload contractor directory &amp; vendor contacts</div>
                        </div>
                      </button>
                    )}
                  </div>

                  {/* Export Section */}
                  <div className="px-1 py-1">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Export &amp; Reports
                    </div>

                    {onExportPpmSchedule && (
                      <button
                        id="export-ppm-schedule-btn"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onExportPpmSchedule();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-slate-800 hover:text-rose-950 dark:hover:text-rose-300 rounded-lg transition-colors cursor-pointer"
                        role="menuitem"
                      >
                        <div className="p-1.5 bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 rounded">
                          <ShieldCheck className="w-4 h-4 text-rose-700 dark:text-rose-300" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <span>Export PPM Schedule &amp; Matrix</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">52-Wk</span>
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">Statutory schedule workbook with 52-week plan (.xlsx)</div>
                        </div>
                      </button>
                    )}

                    <button
                      id="export-excel-btn"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        onExport();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-900 dark:hover:text-emerald-300 rounded-lg transition-colors cursor-pointer"
                      role="menuitem"
                    >
                      <div className="p-1.5 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 rounded">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">Export Excel (.xlsx)</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">Full spreadsheet with SFG20 codes</div>
                      </div>
                    </button>

                    <button
                      id="export-csv-btn"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        onExportCsv();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors cursor-pointer"
                      role="menuitem"
                    >
                      <div className="p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">Export CSV (.csv)</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">Standard comma-separated file</div>
                      </div>
                    </button>

                    <button
                      id="export-pdf-btn"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        onExportPdf();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-slate-800 hover:text-red-900 dark:hover:text-rose-300 rounded-lg transition-colors cursor-pointer"
                      role="menuitem"
                    >
                      <div className="p-1.5 bg-red-100 dark:bg-rose-950/80 text-red-800 dark:text-rose-300 rounded">
                        <FileCheck2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">Export PDF Audit Report</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">Official compliance audit document</div>
                      </div>
                    </button>

                    {onOpenQRStickerSheet && (
                      <button
                        id="export-qr-stickers-btn"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onOpenQRStickerSheet();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-cyan-50 dark:hover:bg-slate-800 hover:text-blue-950 dark:hover:text-cyan-300 rounded-lg transition-colors cursor-pointer"
                        role="menuitem"
                      >
                        <div className="p-1.5 bg-cyan-100 dark:bg-cyan-950/80 text-blue-900 dark:text-cyan-300 rounded">
                          <QrCode className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">Print QR Sticker Sheet</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">Printable asset tags with mobile passports</div>
                        </div>
                      </button>
                    )}

                    {!isDemoMode && onOpenCloudSync && (
                      <button
                        id="header-database-snapshots-btn"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onOpenCloudSync();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-900 dark:hover:text-blue-300 rounded-lg transition-colors cursor-pointer"
                        role="menuitem"
                      >
                        <div className="p-1.5 bg-blue-100 dark:bg-blue-950/80 text-blue-900 dark:text-blue-300 rounded">
                          <Database className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">Database Snapshots &amp; Backups</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">Point-in-time JSON snapshots with current date</div>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Reference Guides Toolbar */}
            <div className="hidden sm:flex items-center bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <button
                id="framework-guide-btn"
                onClick={onOpenFrameworkGuide}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition-all cursor-pointer"
                title="View CLOC & PLR Operational Framework and SFG20 Guidelines"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Standards</span>
              </button>

              {onOpenUserGuide && (
                <button
                  id="sop-guide-btn"
                  data-testid="sop-guide-btn"
                  type="button"
                  onClick={onOpenUserGuide}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 rounded-md transition-all cursor-pointer"
                  title="Open Standard Operating Procedure (SOP) & Technical User Guide"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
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
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700'
                  }`}
                  title="Launch interactive 6-step Guided Walkthrough"
                >
                  <Compass
                    className={`w-3.5 h-3.5 ${
                      isGuidedTourOpen ? 'text-white' : 'text-[#EA580C] dark:text-orange-400'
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
                className="p-1.5 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-600" />
                )}
              </button>
            )}

            {/* Restore Cloud Backup / Reset Defaults (hidden in Demo Mode) */}
            {!isDemoMode && (
              <button
                id="reset-defaults-btn"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-sky-800 dark:text-sky-300 hover:text-sky-950 dark:hover:text-sky-100 bg-sky-50 dark:bg-sky-950/70 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-300 dark:border-sky-800 rounded-lg transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                title="Restore from Latest Online Cloud Backup (or Baseline Register)"
              >
                <CloudDownload className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                <span className="hidden xl:inline">Restore Cloud Backup</span>
              </button>
            )}

            {/* User Account Profile & Dual Sign-in */}
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-200 dark:border-slate-700">
              {isDemoMode ? (
                <button
                  id="header-exit-demo-btn"
                  type="button"
                  onClick={onExitDemo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Exit Live Demo and return to Sign In"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Sign In</span>
                </button>
              ) : user ? (
                <div className="flex items-center gap-1.5">
                  <button
                    id="user-profile-btn"
                    type="button"
                    onClick={onOpenCloudSync}
                    className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-blue-50/80 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 transition cursor-pointer"
                    title={`${getUserDisplayName(user)} (${getUserRoleLabel(user)}${user.email ? ' • ' + user.email : ''})`}
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={getUserDisplayName(user)}
                        className="w-5 h-5 rounded-full border border-blue-300 dark:border-blue-700 object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-blue-800 dark:bg-blue-700 text-white text-[10px] font-black flex items-center justify-center">
                        {getUserInitials(user)}
                      </div>
                    )}
                    <div className="text-left hidden sm:block">
                      <span className="text-xs font-bold text-blue-950 dark:text-blue-100 block max-w-[130px] truncate leading-tight">
                        {getUserDisplayName(user)}
                      </span>
                      <span className={`text-[9px] font-semibold block leading-tight ${
                        isSuperAdmin || isAdmin
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-blue-700 dark:text-blue-300'
                      }`}>
                        {userRoleLabel || (isPinUser(user) ? 'Standard User' : getUserRoleLabel(user))}
                      </span>
                    </div>
                  </button>
                  <button
                    id="header-signout-btn"
                    type="button"
                    onClick={onSignOut}
                    className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-blue-900 dark:text-blue-200 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-blue-300 dark:border-blue-700 rounded-lg transition-all shadow-2xs hover:shadow-xs cursor-pointer active:scale-95"
                  title="Sign in with your 6-digit PIN as a Team Member or with Google for Admin access"
                >
                  <KeyRound className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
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
