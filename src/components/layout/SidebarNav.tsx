import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  ClipboardList,
  Database,
  FileCheck2,
  History,
  LayoutDashboard,
  Network,
  Presentation,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  TableProperties,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import type { ResolvedWorkspaceBranding } from '../../utils/companyBranding';
import type { CompanyRecord, PlatformAdminModuleId } from '../../types';
import type { NavigationLayoutConfig, NavSectionId } from '../../utils/navigationLayout';
import type { RbacActorContext } from '../../utils/rbac';
import {
  SIDEBAR_COLLAPSED_GROUPS_STORAGE_KEY,
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  SIDEBAR_EXPANDED_ITEMS_STORAGE_KEY,
  type SidebarGroupId,
  type SidebarNavItem,
  type SidebarSubItem,
  type SidebarSubTarget,
  buildSidebarNavGroups,
} from '../../utils/sidebarNavigation';

export type SidebarActiveView =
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

export interface SidebarNavProps {
  activeView: SidebarActiveView;
  activeSubItemId?: string | null;
  onSelectView: (view: NavSectionId | 'customize-nav') => void;
  onSelectSubTarget: (parentId: NavSectionId, sub: SidebarSubItem) => void;
  navigationLayout?: NavigationLayoutConfig;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isRealSuperAdmin?: boolean;
  isDemoMode: boolean;
  rbacActor?: RbacActorContext;
  openReactiveCount?: number;
  activeCalloutsCount?: number;
  overdueAndSoonCount?: number;
  expiringDocsCount?: number;
  personalJobsOpenCount?: number;
  activeCompany?: CompanyRecord | null;
  resolvedBranding?: ResolvedWorkspaceBranding;
  companies?: CompanyRecord[];
  onSwitchCompany?: (companyId: string) => void;
  onReturnToSuperAdminDashboard?: () => void;
  onSelectSuperAdminModule?: (module: PlatformAdminModuleId) => void;
  cloudSyncStatus?: 'connected' | 'syncing' | 'disconnected' | 'error' | 'quota_exceeded';
  onOpenCloudSync?: () => void;
  onOpenAiHelpdesk?: () => void;
  onOpenEngineerMobile?: () => void;
  highlightedTourView?: string | null;
  // Mobile slide-over drawer state
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

function getSectionIcon(id: NavSectionId): React.ReactNode {
  const base = 'w-4 h-4 shrink-0';
  switch (id) {
    case 'home':
      return <LayoutDashboard className={`${base} text-blue-600 dark:text-blue-400`} />;
    case 'connected-hub':
      return <Network className={`${base} text-indigo-600 dark:text-indigo-400`} />;
    case 'table':
      return <TableProperties className={`${base} text-cyan-600 dark:text-cyan-400`} />;
    case 'ppm-schedule':
      return <CalendarRange className={`${base} text-emerald-600 dark:text-emerald-400`} />;
    case 'reactive':
      return <Wrench className={`${base} text-orange-600 dark:text-orange-400`} />;
    case 'my-jobs':
      return <ClipboardList className={`${base} text-violet-600 dark:text-violet-400`} />;
    case 'document-vault':
      return <FileCheck2 className={`${base} text-teal-600 dark:text-teal-400`} />;
    case 'risk-intelligence':
      return <ShieldCheck className={`${base} text-red-600 dark:text-red-400`} />;
    case 'audit-trail':
      return <ClipboardCheck className={`${base} text-rose-600 dark:text-rose-400`} />;
    case 'contractors':
      return <Users className={`${base} text-sky-600 dark:text-sky-400`} />;
    case 'job-costing':
      return <Receipt className={`${base} text-green-600 dark:text-green-400`} />;
    case 'board-presentations':
      return <Presentation className={`${base} text-amber-600 dark:text-amber-400`} />;
    case 'data-hub':
      return <Database className={`${base} text-purple-600 dark:text-purple-400`} />;
    case 'changelog':
      return <History className={`${base} text-slate-600 dark:text-slate-300`} />;
    case 'users':
      return <Users className={`${base} text-lime-600 dark:text-lime-400`} />;
    case 'helpdesk':
      return <BookOpen className={`${base} text-fuchsia-600 dark:text-fuchsia-400`} />;
    case 'companies':
      return <Building2 className={`${base} text-pink-600 dark:text-pink-400`} />;
    default:
      return <Activity className={`${base} text-blue-600 dark:text-blue-400`} />;
  }
}

function readStoredBoolean(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function readStoredStringArray(key: string, fallback: string[]): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function isNavItemActive(itemId: NavSectionId, activeView: SidebarActiveView): boolean {
  if (itemId === activeView) return true;
  if (itemId === 'table' && activeView === 'asset-360') return true;
  if (itemId === 'reactive' && (activeView === 'callouts' || activeView === 'engineer-workspace')) {
    return true;
  }
  return false;
}

export const SidebarNav: React.FC<SidebarNavProps> = React.memo(
  ({
    activeView,
    activeSubItemId,
    onSelectView,
    onSelectSubTarget,
    navigationLayout,
    isAdmin,
    isSuperAdmin,
    isRealSuperAdmin = false,
    isDemoMode,
    rbacActor,
    openReactiveCount = 0,
    activeCalloutsCount = 0,
    overdueAndSoonCount = 0,
    expiringDocsCount = 0,
    personalJobsOpenCount = 0,
    activeCompany,
    resolvedBranding,
    companies = [],
    onSwitchCompany,
    onReturnToSuperAdminDashboard,
    cloudSyncStatus = 'connected',
    onOpenCloudSync,
    onOpenAiHelpdesk,
    onOpenEngineerMobile,
    highlightedTourView,
    isMobileOpen,
    onCloseMobile,
  }) => {
    const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
      typeof window !== 'undefined' ? readStoredBoolean(SIDEBAR_COLLAPSED_STORAGE_KEY, false) : false
    );
    const [expandedItems, setExpandedItems] = useState<string[]>(() =>
      typeof window !== 'undefined'
        ? readStoredStringArray(SIDEBAR_EXPANDED_ITEMS_STORAGE_KEY, [])
        : []
    );
    const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() =>
      typeof window !== 'undefined'
        ? readStoredStringArray(SIDEBAR_COLLAPSED_GROUPS_STORAGE_KEY, [])
        : []
    );
    const [isCompanyMenuOpen, setIsCompanyMenuOpen] = useState(false);
    const [flyoutState, setFlyoutState] = useState<{
      item: SidebarNavItem;
      top: number;
    } | null>(null);
    const flyoutCloseTimerRef = useRef<number | null>(null);
    const companyMenuRef = useRef<HTMLDivElement | null>(null);

    const groups = useMemo(
      () =>
        buildSidebarNavGroups({
          navigationLayout,
          isAdmin,
          isSuperAdmin,
          isDemoMode,
          rbacActor,
          openReactiveCount,
          activeCalloutsCount,
          overdueAndSoonCount,
          expiringDocsCount,
          personalJobsOpenCount,
        }),
      [
        navigationLayout,
        isAdmin,
        isSuperAdmin,
        isDemoMode,
        rbacActor,
        openReactiveCount,
        activeCalloutsCount,
        overdueAndSoonCount,
        expiringDocsCount,
        personalJobsOpenCount,
      ]
    );

    const toggleCollapse = () => {
      setIsCollapsed((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
        } catch {
          // ignore
        }
        return next;
      });
      setFlyoutState(null);
    };

    const toggleItemExpand = (id: NavSectionId) => {
      setExpandedItems((prev) => {
        const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
        try {
          window.localStorage.setItem(SIDEBAR_EXPANDED_ITEMS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    };

    const toggleGroupCollapse = (groupId: SidebarGroupId) => {
      setCollapsedGroups((prev) => {
        const next = prev.includes(groupId)
          ? prev.filter((g) => g !== groupId)
          : [...prev, groupId];
        try {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_GROUPS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    };

    useEffect(() => {
      if (!isCompanyMenuOpen) return;
      const handleOutside = (e: MouseEvent) => {
        if (companyMenuRef.current && !companyMenuRef.current.contains(e.target as Node)) {
          setIsCompanyMenuOpen(false);
        }
      };
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }, [isCompanyMenuOpen]);

    useEffect(() => {
      if (!isMobileOpen) return;
      const handleEsc = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onCloseMobile();
      };
      document.addEventListener('keydown', handleEsc);
      return () => document.removeEventListener('keydown', handleEsc);
    }, [isMobileOpen, onCloseMobile]);

    const cancelFlyoutClose = () => {
      if (flyoutCloseTimerRef.current !== null) {
        window.clearTimeout(flyoutCloseTimerRef.current);
        flyoutCloseTimerRef.current = null;
      }
    };

    const scheduleFlyoutClose = () => {
      cancelFlyoutClose();
      flyoutCloseTimerRef.current = window.setTimeout(() => {
        setFlyoutState(null);
      }, 140);
    };

    const handleOpenFlyout = (item: SidebarNavItem, el: HTMLElement) => {
      if (!isCollapsed) return;
      cancelFlyoutClose();
      const rect = el.getBoundingClientRect();
      const maxTop = typeof window !== 'undefined' ? Math.max(16, window.innerHeight - 240) : rect.top;
      setFlyoutState({
        item,
        top: Math.min(rect.top, maxTop),
      });
    };

    const companyLabel = activeCompany?.name || (isDemoMode ? 'JAM College' : 'Estates Workspace');
    const canSwitchCompany = companies.length > 1 && Boolean(onSwitchCompany);

    const syncDotClass =
      cloudSyncStatus === 'connected'
        ? 'bg-emerald-500'
        : cloudSyncStatus === 'syncing'
        ? 'bg-amber-400 animate-pulse'
        : cloudSyncStatus === 'error' || cloudSyncStatus === 'quota_exceeded'
        ? 'bg-rose-500'
        : 'bg-slate-400';

    const renderBadge = (badge: NonNullable<SidebarNavItem['badge']>, compact = false) => {
      const toneClass =
        badge.tone === 'amber'
          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70'
          : badge.tone === 'rose'
          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70'
          : 'bg-[#F3F4F6] dark:bg-slate-800 text-[#4B5563] dark:text-slate-300 border-[#E5E7EB] dark:border-slate-700';

      if (compact) {
        const dotColor =
          badge.tone === 'amber'
            ? 'bg-amber-500'
            : badge.tone === 'rose'
            ? 'bg-rose-500'
            : 'bg-[#111827] dark:bg-slate-200';
        return (
          <span
            className={`absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-bold text-white dark:text-slate-900 flex items-center justify-center ${dotColor}`}
          >
            {badge.count > 99 ? '99+' : badge.count}
          </span>
        );
      }

      return (
        <span
          className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-mono font-semibold border tabular-nums ${toneClass}`}
        >
          {badge.count > 99 ? '99+' : badge.count}
        </span>
      );
    };

    const renderSidebarBody = (mobileDrawer: boolean) => {
      const collapsed = mobileDrawer ? false : isCollapsed;

      return (
        <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 select-none">
          {/* Top Brand + Collapse Control */}
          <div
            className={`h-14 shrink-0 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center ${
              collapsed ? 'justify-center px-2' : 'justify-between px-4'
            }`}
          >
            {collapsed ? (
              <button
                id="sidebar-expand-btn"
                type="button"
                onClick={toggleCollapse}
                title="Expand navigation sidebar"
                aria-label="Expand navigation sidebar"
                className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 flex items-center justify-center hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition cursor-pointer group"
              >
                <span className="w-7 h-7 rounded-lg bg-white border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-center overflow-hidden group-hover:hidden p-0.5">
                  <img
                    src={
                      resolvedBranding?.applyToSidebar && resolvedBranding.hasCustomLogo
                        ? resolvedBranding.iconSrc
                        : BRAND_ICON_SRC
                    }
                    alt={
                      resolvedBranding?.applyToSidebar && resolvedBranding.isCustomised
                        ? resolvedBranding.displayName
                        : BRAND_NAME
                    }
                    className="w-5 h-5 object-contain"
                  />
                </span>
                <ChevronsRight className="w-4 h-4 text-[#4B5563] dark:text-slate-300 hidden group-hover:block" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('home');
                    if (mobileDrawer) onCloseMobile();
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 border border-[#E5E7EB] dark:border-slate-700 overflow-hidden p-0.5">
                    <img
                      src={
                        resolvedBranding?.applyToSidebar && resolvedBranding.hasCustomLogo
                          ? resolvedBranding.logoSrc
                          : BRAND_ICON_SRC
                      }
                      alt={
                        resolvedBranding?.applyToSidebar && resolvedBranding.isCustomised
                          ? resolvedBranding.displayName
                          : BRAND_NAME
                      }
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold tracking-tight text-[#111827] dark:text-white truncate leading-tight">
                      {resolvedBranding?.applyToSidebar && resolvedBranding.isCustomised
                        ? resolvedBranding.displayName
                        : BRAND_NAME}
                    </div>
                    {resolvedBranding?.applyToSidebar &&
                      resolvedBranding.isCustomised &&
                      !resolvedBranding.hidePoweredByBadge && (
                        <div className="text-[10px] font-medium text-[#6B7280] dark:text-slate-400 truncate leading-tight mt-0.5">
                          {resolvedBranding.subtitle || `Powered by ${BRAND_NAME}`}
                        </div>
                      )}
                  </div>
                </button>

                {mobileDrawer ? (
                  <button
                    type="button"
                    onClick={onCloseMobile}
                    aria-label="Close navigation menu"
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    id="sidebar-collapse-btn"
                    type="button"
                    onClick={toggleCollapse}
                    title="Collapse sidebar to icon rail"
                    aria-label="Collapse sidebar to icon rail"
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <ChevronsLeft className="w-4 h-4" />
                  </button>
                )}
              </>
            )}
          </div>

          {/* Workspace / Company Switcher */}
          {!collapsed && (
            <div ref={companyMenuRef} className="px-3 py-2.5 border-b border-[#E5E7EB] dark:border-slate-800 shrink-0 relative">
              <button
                id="sidebar-company-switcher-btn"
                type="button"
                onClick={() => {
                  if (canSwitchCompany || onReturnToSuperAdminDashboard) {
                    setIsCompanyMenuOpen((prev) => !prev);
                  } else if (onOpenCloudSync && !isDemoMode) {
                    onOpenCloudSync();
                  }
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800/70 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                title={canSwitchCompany ? 'Switch company workspace' : companyLabel}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${isDemoMode ? 'bg-emerald-500' : syncDotClass}`}
                    title={isDemoMode ? 'Interactive Sandbox' : `Cloud sync: ${cloudSyncStatus}`}
                  />
                  <span className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                    {companyLabel}
                  </span>
                </div>
                {(canSwitchCompany || onReturnToSuperAdminDashboard) && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#6B7280] shrink-0 transition-transform ${
                      isCompanyMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              {isCompanyMenuOpen && (canSwitchCompany || onReturnToSuperAdminDashboard) && (
                <div className="absolute left-3 right-3 top-[46px] z-50 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-lg py-1.5 max-h-64 overflow-y-auto">
                  {onReturnToSuperAdminDashboard && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCompanyMenuOpen(false);
                        onReturnToSuperAdminDashboard();
                        if (mobileDrawer) onCloseMobile();
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 flex items-center gap-2 border-b border-[#E5E7EB] dark:border-slate-800 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Return to Super Admin</span>
                    </button>
                  )}
                  {companies.map((c) => {
                    const isCurrent = activeCompany?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setIsCompanyMenuOpen(false);
                          onSwitchCompany?.(c.id);
                          if (mobileDrawer) onCloseMobile();
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          isCurrent
                            ? 'bg-[#F3F4F6] dark:bg-slate-800 font-semibold text-[#111827] dark:text-white'
                            : 'text-[#374151] dark:text-slate-300 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {isCurrent && <Check className="w-3.5 h-3.5 text-[#111827] dark:text-white shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Scrollable Module Groups */}
          <nav
            aria-label="Primary estates modules"
            className={`flex-1 overflow-y-auto py-3 ${collapsed ? 'px-2 space-y-2' : 'px-2.5 space-y-4'}`}
          >
            {groups.map((group) => {
              const isGroupCollapsed = !collapsed && collapsedGroups.includes(group.id);
              return (
                <div key={group.id} className="space-y-0.5">
                  {!collapsed ? (
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapse(group.id)}
                      aria-expanded={!isGroupCollapsed}
                      className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200 transition cursor-pointer"
                    >
                      <span>{group.label}</span>
                      {isGroupCollapsed ? (
                        <ChevronRight className="w-3 h-3 opacity-70" />
                      ) : (
                        <ChevronDown className="w-3 h-3 opacity-70" />
                      )}
                    </button>
                  ) : (
                    <div className="mx-2 my-1 border-t border-[#E5E7EB] dark:border-slate-800 first:hidden" />
                  )}

                  {!isGroupCollapsed && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const isActive = isNavItemActive(item.id, activeView);
                        const hasSubItems = item.subItems.length > 0;
                        const isExpanded = !collapsed && hasSubItems && expandedItems.includes(item.id);
                        const isTourHighlighted = highlightedTourView === item.id;

                        if (collapsed) {
                          return (
                            <div
                              key={item.id}
                              onMouseEnter={(e) => handleOpenFlyout(item, e.currentTarget)}
                              onMouseLeave={scheduleFlyoutClose}
                              className="relative flex justify-center"
                            >
                              <button
                                id={item.buttonId}
                                type="button"
                                onClick={() => {
                                  onSelectView(item.id);
                                  setFlyoutState(null);
                                }}
                                aria-label={item.label}
                                title={item.label}
                                style={
                                  isActive &&
                                  resolvedBranding?.applyToSidebar &&
                                  resolvedBranding.isCustomised
                                    ? {
                                        backgroundColor: resolvedBranding.tintBg,
                                        boxShadow: `inset 2px 0 0 ${resolvedBranding.primaryColor}`,
                                      }
                                    : undefined
                                }
                                className={`relative w-10 h-10 rounded-lg flex items-center justify-center transition cursor-pointer ${
                                  isActive
                                    ? 'bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-white font-semibold'
                                    : 'text-[#6B7280] dark:text-slate-400 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60 hover:text-[#111827] dark:hover:text-white'
                                } ${isTourHighlighted ? 'ring-2 ring-orange-500' : ''}`}
                              >
                                {getSectionIcon(item.id)}
                                {item.badge && renderBadge(item.badge, true)}
                              </button>
                            </div>
                          );
                        }

                        return (
                          <div key={item.id}>
                            <div
                              style={
                                isActive &&
                                resolvedBranding?.applyToSidebar &&
                                resolvedBranding.isCustomised
                                  ? {
                                      backgroundColor: resolvedBranding.tintBg,
                                      boxShadow: `inset 3px 0 0 ${resolvedBranding.primaryColor}`,
                                    }
                                  : undefined
                              }
                              className={`group flex items-center rounded-lg transition-colors ${
                                isActive
                                  ? 'bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-white'
                                  : 'text-[#374151] dark:text-slate-300 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60 hover:text-[#111827] dark:hover:text-white'
                              } ${isTourHighlighted ? 'ring-2 ring-orange-500' : ''}`}
                            >
                              <button
                                id={item.buttonId}
                                type="button"
                                onClick={() => {
                                  onSelectView(item.id);
                                  if (mobileDrawer) onCloseMobile();
                                }}
                                className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left text-[13px] leading-tight cursor-pointer"
                                title={item.description}
                              >
                                <span className="shrink-0">
                                  {getSectionIcon(item.id)}
                                </span>
                                <span
                                  className={`truncate ${
                                    isActive ? 'font-semibold' : 'font-medium'
                                  }`}
                                >
                                  {item.label}
                                </span>
                              </button>

                              <div className="flex items-center gap-1 pr-1.5 shrink-0">
                                {item.badge && renderBadge(item.badge)}
                                {hasSubItems && (
                                  <button
                                    id={`sidebar-expand-${item.id}`}
                                    type="button"
                                    aria-expanded={isExpanded}
                                    aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${item.label} options`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleItemExpand(item.id);
                                    }}
                                    className="w-6 h-6 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                                  >
                                    {isExpanded ? (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Expanded Inline Sub-Options Tree */}
                            {isExpanded && (
                              <div className="ml-[19px] mt-0.5 mb-1 pl-3 border-l border-[#E5E7EB] dark:border-slate-700 space-y-0.5">
                                {item.subItems.map((sub) => {
                                  const isSubActive = activeSubItemId === sub.id && isActive;
                                  return (
                                    <button
                                      key={sub.id}
                                      id={sub.id}
                                      type="button"
                                      onClick={() => {
                                        onSelectSubTarget(item.id, sub);
                                        if (mobileDrawer) onCloseMobile();
                                      }}
                                      className={`w-full text-left px-2 py-1.5 rounded-md text-xs transition cursor-pointer truncate ${
                                        isSubActive
                                          ? 'bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-white font-semibold'
                                          : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60 font-medium'
                                      }`}
                                    >
                                      {sub.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Subtle Customise Navigation link */}
            {!collapsed && rbacActor?.baseRole !== 'engineer' && rbacActor?.baseRole !== 'standard_user' && (
              <div className="pt-1 border-t border-[#E5E7EB]/70 dark:border-slate-800/70">
                <button
                  id="sidebar-customize-nav-btn"
                  type="button"
                  onClick={() => {
                    onSelectView('customize-nav');
                    if (mobileDrawer) onCloseMobile();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                    activeView === 'customize-nav'
                      ? 'bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-white font-semibold'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60 font-medium'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                  <span>Customise Sidebar</span>
                </button>
              </div>
            )}
          </nav>

          {/* Bottom Docked Utility Buttons (Zero Floating Overlap!) */}
          <div
            className={`shrink-0 border-t border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 ${
              collapsed ? 'p-2 flex flex-col items-center gap-1.5' : 'p-2.5 flex items-center gap-1.5'
            }`}
          >
            {onOpenAiHelpdesk && (
              <button
                id="sidebar-ai-helpdesk-btn"
                type="button"
                onClick={() => {
                  onOpenAiHelpdesk();
                  if (mobileDrawer) onCloseMobile();
                }}
                title="Ask Estates CAFM AI Helpdesk"
                aria-label="Open AI Helpdesk Assistant"
                className={
                  collapsed
                    ? 'w-10 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 text-[#111827] dark:text-white flex items-center justify-center transition cursor-pointer'
                    : 'flex-1 h-9 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 hover:bg-[#F3F4F6] dark:hover:bg-slate-700 text-xs font-semibold text-[#111827] dark:text-white inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap'
                }
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                {!collapsed && <span>AI Helpdesk</span>}
              </button>
            )}

            {onOpenEngineerMobile && (
              <button
                id="sidebar-engineer-mobile-btn"
                type="button"
                onClick={() => {
                  onOpenEngineerMobile();
                  if (mobileDrawer) onCloseMobile();
                }}
                title="Open Mobile Engineer Field View"
                aria-label="Open Engineer Mobile View"
                className={
                  collapsed
                    ? 'w-10 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-[#374151] dark:text-slate-200 flex items-center justify-center transition cursor-pointer'
                    : 'flex-1 h-9 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-xs font-semibold text-[#374151] dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap'
                }
              >
                <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                {!collapsed && <span>Engineer</span>}
              </button>
            )}
          </div>
        </div>
      );
    };

    return (
      <>
        {/* Desktop Persistent Collapsible Sidebar */}
        <aside
          id="app-sidebar-nav"
          data-collapsed={isCollapsed ? 'true' : 'false'}
          className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-[#E5E7EB] dark:border-slate-800 transition-[width] duration-200 ease-out z-30 ${
            isCollapsed ? 'w-[64px]' : 'w-[256px]'
          }`}
        >
          {renderSidebarBody(false)}
        </aside>

        {/* Collapsed Icon Rail Hover Flyout Popover */}
        {isCollapsed && flyoutState && (
          <div
            id="sidebar-rail-flyout"
            onMouseEnter={cancelFlyoutClose}
            onMouseLeave={scheduleFlyoutClose}
            style={{ top: flyoutState.top }}
            className="hidden lg:block fixed left-[68px] z-[60] w-56 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl py-2 px-1.5 animate-fadeIn"
          >
            <button
              type="button"
              onClick={() => {
                onSelectView(flyoutState.item.id);
                setFlyoutState(null);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <span className="text-xs font-bold text-[#111827] dark:text-white truncate">
                {flyoutState.item.label}
              </span>
              {flyoutState.item.badge && renderBadge(flyoutState.item.badge)}
            </button>

            {flyoutState.item.subItems.length > 0 && (
              <div className="mt-1 pt-1 border-t border-[#E5E7EB] dark:border-slate-800 space-y-0.5">
                {flyoutState.item.subItems.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      onSelectSubTarget(flyoutState.item.id, sub);
                      setFlyoutState(null);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md text-left text-xs font-medium text-[#4B5563] dark:text-slate-300 hover:text-[#111827] dark:hover:text-white hover:bg-[#F8F9FA] dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Mobile Responsive Slide-Over Sidebar Drawer */}
        {isMobileOpen && (
          <div className="lg:hidden fixed inset-0 z-[75] flex">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <aside
              id="mobile-sidebar-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Estates CAFM Navigation"
              className="relative w-[272px] max-w-[85vw] h-full bg-white dark:bg-slate-900 shadow-2xl border-r border-[#E5E7EB] dark:border-slate-800 z-10"
            >
              {renderSidebarBody(true)}
            </aside>
          </div>
        )}
      </>
    );
  }
);

SidebarNav.displayName = 'SidebarNav';
