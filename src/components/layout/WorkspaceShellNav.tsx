import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cloud,
  Database,
  FileCheck2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  PanelLeft,
  PhoneCall,
  Plus,
  Presentation,
  Receipt,
  Search,
  ShieldCheck,
  Smartphone,
  Sun,
  TableProperties,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CompanyRecord, ManagedTeamMember } from '../../types';
import type { ThemeMode } from '../../utils/theme';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import {
  AppViewId,
  formatRbacBaseRoleLabel,
  RbacActorContext,
} from '../../utils/rbac';
import {
  getLeftRailGroupsForActor,
  RailNavActionId,
  RailNavItem,
} from '../../utils/uxSprintHelpers';

const VIEW_BREADCRUMB_LABELS: Record<AppViewId, string> = {
  home: 'Command Home',
  table: 'Assets & Asset 360°',
  'asset-360': 'Asset 360° Lifecycle',
  'ppm-schedule': 'PPM Compliance Schedule',
  'risk-intelligence': 'Risk Intelligence',
  contractors: 'Contractors & Contracts',
  reactive: 'Reactive & Dispatch',
  callouts: 'Reactive & Dispatch',
  'audit-trail': 'Audit Trail',
  'document-vault': 'Compliance Vault',
  'job-costing': 'Quotes & Purchase Orders',
  'my-jobs': 'My Tasks',
  'data-hub': 'Data & Audit Hub',
  changelog: 'Activity Log',
  users: 'Users, Roles & Backups',
  companies: 'Super User Platform Console',
  'customize-nav': 'Navigation Preferences',
  'engineer-workspace': 'My Shift · Field Execution',
  'standard-portal': 'Fault Portal',
};

export interface WorkspaceShellNavProps {
  activeView: AppViewId;
  onSelectView: (view: AppViewId) => void;
  onOpenVisualConnectionMap: () => void;
  onOpenBoardPack?: () => void;
  rbacActor: RbacActorContext;
  activeCompany?: CompanyRecord | null;
  companies?: CompanyRecord[];
  onSwitchCompany?: (companyId: string) => void;
  onReturnToSuperAdminDashboard?: () => void;
  isRealSuperAdmin?: boolean;
  isDemoMode?: boolean;
  user?: User | null;
  currentUserDisplayName: string;
  userRoleLabel?: string;
  cloudSyncStatus?: 'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded';
  onOpenCloudSync?: () => void;
  onSignOut?: () => Promise<void>;
  onExitDemo?: () => void;
  theme?: ThemeMode;
  onThemeChange?: (theme: ThemeMode) => void;
  onOpenCommandPalette: () => void;
  onOpenNewAsset: () => void;
  onOpenNewCallout: () => void;
  onOpenNewPersonalJob: () => void;
  onOpenEmergencyDirectory: () => void;
  onOpenEngineerMobile?: () => void;
  onSwitchToClassicHeader: () => void;
  counts: {
    openReactive: number;
    expiringDocs: number;
    purchaseOrders: number;
    contractors: number;
    teamMembers: number;
    companies: number;
  };
  impersonatedMember?: ManagedTeamMember | null;
  onExitImpersonation?: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onSetMobileOpen: (open: boolean) => void;
}

function renderRailIcon(id: RailNavActionId, isActive: boolean): React.ReactNode {
  const cls = `w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#6B7280]'}`;
  switch (id) {
    case 'home':
      return <LayoutDashboard className={cls} />;
    case 'reactive':
    case 'callouts':
    case 'engineer-workspace':
      return <Wrench className={cls} />;
    case 'action:visual-map':
      return <Network className={cls} />;
    case 'table':
    case 'asset-360':
      return <TableProperties className={cls} />;
    case 'ppm-schedule':
      return <CalendarRange className={cls} />;
    case 'document-vault':
      return <FileCheck2 className={cls} />;
    case 'contractors':
      return <Users className={cls} />;
    case 'job-costing':
      return <Receipt className={cls} />;
    case 'action:board-pack':
      return <Presentation className={cls} />;
    case 'users':
      return <UserCog className={cls} />;
    case 'data-hub':
      return <Database className={cls} />;
    case 'changelog':
      return <History className={cls} />;
    case 'companies':
      return <ShieldCheck className={cls} />;
    case 'my-jobs':
      return <ClipboardList className={cls} />;
    default:
      return <LayoutDashboard className={cls} />;
  }
}

export const WorkspaceSidebarRail: React.FC<WorkspaceShellNavProps> = ({
  activeView,
  onSelectView,
  onOpenVisualConnectionMap,
  onOpenBoardPack,
  rbacActor,
  activeCompany,
  currentUserDisplayName,
  userRoleLabel,
  isDemoMode,
  onSignOut,
  onExitDemo,
  onSwitchToClassicHeader,
  counts,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onSetMobileOpen,
}) => {
  const groups = getLeftRailGroupsForActor(rbacActor);
  if (groups.length === 0) return null;

  const handleClickItem = (item: RailNavItem) => {
    onSetMobileOpen(false);
    if (item.id === 'action:visual-map') {
      onOpenVisualConnectionMap();
      return;
    }
    if (item.id === 'action:board-pack') {
      onOpenBoardPack?.();
      return;
    }
    onSelectView(item.id);
  };

  const isItemActive = (item: RailNavItem): boolean => {
    if (item.id === 'table' && activeView === 'asset-360') return true;
    if (item.id === 'reactive' && activeView === 'callouts') return true;
    return item.id === activeView;
  };

  const getBadgeValue = (item: RailNavItem): number => {
    if (!item.badgeKey) return 0;
    return counts[item.badgeKey] || 0;
  };

  const initials = currentUserDisplayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

  const railContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-[#E5E7EB] dark:border-slate-800 text-[#111827] dark:text-slate-100 select-none">
      {/* Brand + Company Header */}
      <div className="h-14 px-3.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() =>
            onSelectView(
              rbacActor.baseRole === 'engineer' ? 'engineer-workspace' : 'home'
            )
          }
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          title={activeCompany?.name || BRAND_NAME}
        >
          <img
            src={BRAND_ICON_SRC}
            alt={BRAND_NAME}
            className="w-7 h-7 rounded-lg border border-[#E5E7EB] shrink-0 object-contain bg-white"
          />
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="text-[13px] font-bold tracking-tight text-[#111827] dark:text-white leading-tight truncate">
                EstatesCAFM
              </div>
              <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate leading-tight mt-0.5">
                {activeCompany?.name || 'Estates Workspace'}
              </div>
            </div>
          )}
        </button>

        <button
          id="rail-collapse-toggle-btn"
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex items-center justify-center w-6 h-6 rounded-md text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA] dark:hover:bg-slate-800 cursor-pointer shrink-0"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => onSetMobileOpen(false)}
          className="lg:hidden inline-flex items-center justify-center w-7 h-7 rounded-md text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grouped Navigation Sections */}
      <nav
        aria-label="Workspace navigation"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
      >
        {groups.map((group) => (
          <div key={group.title}>
            {!isCollapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider uppercase text-[#6B7280] dark:text-slate-400">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isItemActive(item);
                const badge = getBadgeValue(item);
                return (
                  <button
                    key={item.id}
                    id={`rail-nav-${item.id.replace(/[^a-z0-9-]/gi, '-')}`}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleClickItem(item)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-2.5'
                    } py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827]'
                        : 'text-[#111827] dark:text-slate-200 hover:bg-[#F8F9FA] dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {renderRailIcon(item.id, active)}
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCollapsed && badge > 0 && (
                      <span
                        className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-semibold font-mono tabular-nums shrink-0 ${
                          active
                            ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-[#111827]'
                            : item.badgeTone === 'amber'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-[#F8F9FA] text-[#6B7280] border border-[#E5E7EB]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Footer: Layout Preference + User Pill */}
      <div className="p-2.5 border-t border-[#E5E7EB] dark:border-slate-800 space-y-2 shrink-0">
        {!isCollapsed && (
          <button
            id="btn-switch-classic-header"
            type="button"
            onClick={onSwitchToClassicHeader}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Switch back to classic horizontal top navigation bar"
          >
            <span className="inline-flex items-center gap-1.5">
              <PanelLeft className="w-3.5 h-3.5" />
              <span>Classic Top Bar</span>
            </span>
            <span className="text-[10px] text-[#6B7280]">Switch</span>
          </button>
        )}

        <div
          className={`flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between'
          } gap-2 px-2 py-1.5 rounded-lg bg-[#F8F9FA] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[#111827] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
              {initials}
            </span>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#111827] dark:text-white truncate leading-tight">
                  {currentUserDisplayName}
                </div>
                <div className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate leading-tight">
                  {userRoleLabel || formatRbacBaseRoleLabel(rbacActor.baseRole)}
                </div>
              </div>
            )}
          </div>
          {!isCollapsed && (onExitDemo || onSignOut) && (
            <button
              type="button"
              onClick={() => {
                if (isDemoMode && onExitDemo) onExitDemo();
                else if (onSignOut) void onSignOut();
              }}
              className="p-1 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer shrink-0"
              title={isDemoMode ? 'Exit Live Sandbox' : 'Sign out'}
              aria-label={isDemoMode ? 'Exit Live Sandbox' : 'Sign out'}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Left Rail */}
      <aside
        id="workspace-left-rail"
        className={`hidden lg:block shrink-0 sticky top-0 h-screen z-30 transition-all duration-150 ${
          isCollapsed ? 'w-16' : 'w-[228px]'
        }`}
      >
        {railContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => onSetMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[85vw] h-full shadow-xl">
            {railContent}
          </div>
        </div>
      )}
    </>
  );
};

export const WorkspaceTopActionBar: React.FC<WorkspaceShellNavProps> = ({
  activeView,
  rbacActor,
  activeCompany,
  companies = [],
  onSwitchCompany,
  onReturnToSuperAdminDashboard,
  isRealSuperAdmin,
  isDemoMode,
  cloudSyncStatus = 'disconnected',
  onOpenCloudSync,
  theme = 'light',
  onThemeChange,
  onOpenCommandPalette,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenNewPersonalJob,
  onOpenEmergencyDirectory,
  onOpenEngineerMobile,
  onSetMobileOpen,
}) => {
  const [quickOpen, setQuickOpen] = useState(false);
  const [companyMenuOpen, setCompanyMenuOpen] = useState(false);
  const quickRef = useRef<HTMLDivElement>(null);
  const companyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (quickRef.current && !quickRef.current.contains(e.target as Node)) {
        setQuickOpen(false);
      }
      if (companyRef.current && !companyRef.current.contains(e.target as Node)) {
        setCompanyMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isAdmin = rbacActor.baseRole === 'admin' || rbacActor.isSuperAdmin;
  const pageTitle = VIEW_BREADCRUMB_LABELS[activeView] || 'Workspace';

  return (
    <header
      id="workspace-minimal-top-bar"
      className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-[#E5E7EB] dark:border-slate-800 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3"
    >
      {/* Left: Mobile Drawer Trigger + Calm Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => onSetMobileOpen(true)}
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E5E7EB] text-[#111827] hover:bg-[#F8F9FA] cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs sm:text-[13px] min-w-0"
        >
          {isRealSuperAdmin && !isDemoMode && companies.length > 1 && onSwitchCompany ? (
            <div className="relative" ref={companyRef}>
              <button
                type="button"
                onClick={() => setCompanyMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[#6B7280] hover:text-[#111827] font-medium truncate max-w-[170px] cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{activeCompany?.name || 'Workspace'}</span>
                <ChevronDown className="w-3 h-3 shrink-0" />
              </button>
              {companyMenuOpen && (
                <div className="absolute left-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 rounded-xl shadow-lg py-1.5 z-40">
                  {onReturnToSuperAdminDashboard && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompanyMenuOpen(false);
                        onReturnToSuperAdminDashboard();
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center gap-2 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                      <span>Return to Super User Console</span>
                    </button>
                  )}
                  <div className="max-h-60 overflow-y-auto py-1">
                    {companies.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCompanyMenuOpen(false);
                          onSwitchCompany(c.id);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-[#F8F9FA] cursor-pointer ${
                          c.id === activeCompany?.id
                            ? 'font-semibold text-[#111827] bg-[#F8F9FA]'
                            : 'text-[#6B7280]'
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        <span className="font-mono text-[10px]">{c.code}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <span className="text-[#6B7280] dark:text-slate-400 font-medium truncate max-w-[170px] hidden sm:inline">
              {activeCompany?.name || 'Estates Workspace'}
            </span>
          )}
          <span className="text-[#D1D5DB] hidden sm:inline">/</span>
          <span className="font-semibold text-[#111827] dark:text-white truncate">
            {pageTitle}
          </span>
        </nav>
      </div>

      {/* Center: Calm Global Cmd+K Search Bar */}
      <button
        id="topbar-global-search-btn"
        type="button"
        onClick={onOpenCommandPalette}
        className="hidden md:flex items-center justify-between w-full max-w-sm px-3 py-1.5 rounded-lg bg-[#F8F9FA] dark:bg-slate-800/80 border border-[#E5E7EB] dark:border-slate-700 text-xs text-[#6B7280] hover:border-gray-300 hover:text-[#111827] transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Search assets, jobs, POs…</span>
        </span>
        <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-[10px] font-mono text-[#6B7280] shrink-0">
          ⌘K
        </kbd>
      </button>

      {/* Right: Subtle Utilities + Single Primary + Quick Action */}
      <div className="flex items-center gap-2 shrink-0">
        {onOpenEngineerMobile && isAdmin && (
          <button
            type="button"
            onClick={onOpenEngineerMobile}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#111827] cursor-pointer"
            title="Preview mobile Engineer console"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#6B7280]" />
            <span>Field App</span>
          </button>
        )}

        {onOpenCloudSync && !isDemoMode && (
          <button
            type="button"
            onClick={onOpenCloudSync}
            className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-[11px] font-medium text-[#6B7280] cursor-pointer"
            title={`Cloud sync status: ${cloudSyncStatus}`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                cloudSyncStatus === 'connected'
                  ? 'bg-emerald-500'
                  : cloudSyncStatus === 'syncing'
                  ? 'bg-amber-500'
                  : 'bg-gray-400'
              }`}
            />
            <Cloud className="w-3.5 h-3.5" />
          </button>
        )}

        {onThemeChange && (
          <button
            type="button"
            onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E5E7EB] bg-white dark:bg-slate-800 text-[#6B7280] hover:text-[#111827] cursor-pointer"
            title="Toggle light/dark mode"
            aria-label="Toggle light or dark mode"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        )}

        {/* Single High-Contrast + Quick Action Button */}
        <div className="relative" ref={quickRef}>
          <button
            id="topbar-quick-action-btn"
            type="button"
            onClick={() => setQuickOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Quick Action</span>
          </button>

          {quickOpen && (
            <div
              id="topbar-quick-action-menu"
              className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-50"
            >
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    onOpenNewAsset();
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-[#F8F9FA] flex items-center gap-2.5 text-[#111827] cursor-pointer"
                >
                  <TableProperties className="w-4 h-4 text-[#6B7280]" />
                  <div>
                    <div className="font-semibold">New Plant Asset</div>
                    <div className="text-[11px] text-[#6B7280]">Register equipment &amp; SFG20</div>
                  </div>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  onOpenNewCallout();
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-[#F8F9FA] flex items-center gap-2.5 text-[#111827] cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-[#6B7280]" />
                <div>
                  <div className="font-semibold">Log Breakdown / Callout</div>
                  <div className="text-[11px] text-[#6B7280]">In-house or contractor dispatch</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  onOpenNewPersonalJob();
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-[#F8F9FA] flex items-center gap-2.5 text-[#111827] cursor-pointer"
              >
                <ClipboardList className="w-4 h-4 text-[#6B7280]" />
                <div>
                  <div className="font-semibold">Personal Estates Task</div>
                  <div className="text-[11px] text-[#6B7280]">Track follow-up &amp; handover</div>
                </div>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    onOpenEmergencyDirectory();
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-[#F8F9FA] flex items-center gap-2.5 text-[#111827] border-t border-[#E5E7EB] mt-1 pt-2 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4 text-red-600" />
                  <div>
                    <div className="font-semibold">Emergency Contacts</div>
                    <div className="text-[11px] text-[#6B7280]">24/7 contractor callout numbers</div>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
