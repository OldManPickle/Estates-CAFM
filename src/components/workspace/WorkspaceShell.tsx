import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarRange,
  ChevronDown,
  Cloud,
  Database,
  HardHat,
  HelpCircle,
  Inbox,
  LogOut,
  Menu,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssetItem,
  CalloutRecord,
  CompanyRecord,
} from '../../types';
import { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { PurchaseOrderRecord } from '../../types/purchaseOrder';
import { DrawerSelection } from './MasterDetailDrawer';

export type WorkspaceNavSection =
  | 'home'
  | 'reactive'
  | 'ppm-schedule'
  | 'po-tracker'
  | 'table'
  | 'qr-portals'
  | 'contractors'
  | 'settings';

interface WorkspaceShellProps {
  activeSection: WorkspaceNavSection;
  onNavigate: (section: WorkspaceNavSection) => void;
  onLogBreakdown: () => void;
  // Global Search
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  assets: AssetItem[];
  reactiveJobs: ReactiveBreakdownJob[];
  callouts: CalloutRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  onSelectSearchResult: (selection: DrawerSelection) => void;
  // Tenant / Site Switcher
  companies: CompanyRecord[];
  activeCompany: CompanyRecord | null;
  isSuperAdmin: boolean;
  onSelectCompany?: (companyId: string) => void;
  buildings: string[];
  activeSiteFilter: string;
  onSiteFilterChange: (building: string) => void;
  // Counts for subtle rail indicators
  openWorkOrdersCount: number;
  triageActionableCount: number;
  pendingPoCount: number;
  // User profile & utility actions
  userDisplayName: string;
  userRoleLabel: string;
  userInitials: string;
  isLiveDemo?: boolean;
  onSignOut: () => void;
  onOpenSyncModal: () => void;
  onOpenUserGuide: () => void;
  onOpenFrameworkGuide: () => void;
  onOpenEngineerMobile: () => void;
  onStartGuidedTour?: () => void;
  // Slots
  pulseStrip: React.ReactNode;
  topBanner?: React.ReactNode;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activeSection,
  onNavigate,
  onLogBreakdown,
  globalSearchQuery,
  onGlobalSearchChange,
  assets,
  reactiveJobs,
  callouts,
  purchaseOrders,
  onSelectSearchResult,
  companies,
  activeCompany,
  isSuperAdmin,
  onSelectCompany,
  buildings,
  activeSiteFilter,
  onSiteFilterChange,
  openWorkOrdersCount,
  triageActionableCount,
  pendingPoCount,
  userDisplayName,
  userRoleLabel,
  userInitials,
  isLiveDemo = false,
  onSignOut,
  onOpenSyncModal,
  onOpenUserGuide,
  onOpenFrameworkGuide,
  onOpenEngineerMobile,
  onStartGuidedTour,
  pulseStrip,
  topBanner,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [siteMenuOpen, setSiteMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const siteMenuRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        setSearchFocused(true);
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setSiteMenuOpen(false);
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside click handlers
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (siteMenuRef.current && !siteMenuRef.current.contains(target)) {
        setSiteMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Instant Cross-Entity Search Results
  const instantResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedJobs = reactiveJobs
      .filter((j) =>
        [j.referenceNumber, j.description, j.assetCode, j.site, j.location, j.assignedEngineerName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4);

    const matchedAssets = assets
      .filter(
        (a) =>
          !a.isVirtualParent &&
          [a.assetCode, a.assetDescription, a.building, a.location, a.sfg20Code, a.assetSystem]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 4);

    const matchedPos = purchaseOrders
      .filter((p) =>
        [p.poNumber, p.title, p.vendorName, p.linkedWorkOrderRef, p.linkedAssetCode, p.building]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 3);

    const matchedCallouts = callouts
      .filter((c) =>
        [c.referenceNumber, c.defectDescription, c.assetCode, c.building, c.location]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 2);

    const total =
      matchedJobs.length + matchedAssets.length + matchedPos.length + matchedCallouts.length;

    return { matchedJobs, matchedAssets, matchedPos, matchedCallouts, total };
  }, [globalSearchQuery, reactiveJobs, assets, purchaseOrders, callouts]);

  const operationsNav: Array<{
    id: WorkspaceNavSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'home',
      label: 'Triage Queue',
      icon: <Inbox className="w-4 h-4 shrink-0" />,
      count: triageActionableCount > 0 ? triageActionableCount : undefined,
    },
    {
      id: 'reactive',
      label: 'Live Work Orders',
      icon: <Wrench className="w-4 h-4 shrink-0" />,
      count: openWorkOrdersCount > 0 ? openWorkOrdersCount : undefined,
    },
    {
      id: 'ppm-schedule',
      label: '52-Week PPM Planner',
      icon: <CalendarRange className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'po-tracker',
      label: 'PO Tracker',
      icon: <Receipt className="w-4 h-4 shrink-0" />,
      count: pendingPoCount > 0 ? pendingPoCount : undefined,
    },
  ];

  const directoryNav: Array<{
    id: WorkspaceNavSection;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'table',
      label: 'Asset Register',
      icon: <Database className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'qr-portals',
      label: 'QR Breakdown Portals',
      icon: <QrCode className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'contractors',
      label: 'Contractors',
      icon: <HardHat className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleNavClick = (section: WorkspaceNavSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  const renderRailContent = () => (
    <div className="flex flex-col h-full bg-white">
      {/* Workspace Brand */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#E2E8F0] shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 tracking-tight truncate">
              Estates CAFM
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {activeCompany?.name || 'Operations Workspace'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Top Primary Pill CTA */}
      <div className="px-3 pt-3.5 pb-2">
        <button
          id="rail-log-breakdown-btn"
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onLogBreakdown();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold tracking-tight transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Log Breakdown</span>
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4" aria-label="Primary Workspace Navigation">
        {/* Operations */}
        <div>
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Operations
          </div>
          <div className="space-y-0.5">
            {operationsNav.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-rail-${item.id}`}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                      : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-slate-900 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={isActive ? 'text-[#0F766E]' : 'text-slate-400'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] font-semibold px-1.5 py-0.2 rounded-md ${
                        isActive
                          ? 'bg-[#CCFBF1] text-[#0F766E]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline 1px Divider */}
        <div className="border-t border-[#E2E8F0] mx-1" />

        {/* Directory & Admin */}
        <div>
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Directory &amp; Admin
          </div>
          <div className="space-y-0.5">
            {directoryNav.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-rail-${item.id}`}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                      : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-slate-900 font-medium'
                  }`}
                >
                  <span className={isActive ? 'text-[#0F766E]' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Bottom Compact Field Engineer Utility */}
      <div className="p-2.5 border-t border-[#E2E8F0] space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onOpenEngineerMobile();
          }}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-[#F8FAFC] hover:text-slate-900 transition-colors cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">Engineer Mobile View</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Left Navigation Rail (240px) */}
      <aside className="hidden lg:block w-[240px] shrink-0 border-r border-[#E2E8F0] bg-white sticky top-0 h-screen z-30">
        {renderRailContent()}
      </aside>

      {/* Mobile Collapsible Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-[264px] max-w-[85vw] h-full bg-white border-r border-[#E2E8F0] m3-elevated-overlay z-10">
            {renderRailContent()}
          </div>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Optional Demo / Quota Top Banner */}
        {topBanner}

        {/* Top Sticky Command Header (56px) */}
        <header className="h-14 sticky top-0 z-30 bg-white border-b border-[#E2E8F0] px-3 lg:px-6 flex items-center justify-between gap-3">
          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC] rounded-lg cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Global Cmd/Ctrl + K Instant Search */}
          <div ref={searchContainerRef} className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              id="global-command-search-input"
              type="text"
              value={globalSearchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                onGlobalSearchChange(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search Asset Tags, Work Order IDs, PO numbers, Locations..."
              className="w-full h-9 pl-9 pr-16 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E] transition-colors"
            />
            {globalSearchQuery ? (
              <button
                type="button"
                onClick={() => {
                  onGlobalSearchChange('');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-[#E2E8F0] rounded absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                ⌘K
              </kbd>
            )}

            {/* Instant Search Results Dropdown */}
            {searchFocused && instantResults && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E2E8F0] rounded-lg m3-elevated-overlay z-50 overflow-hidden max-h-[70vh] overflow-y-auto">
                {instantResults.total === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    No matching work orders, assets, or POs for{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      "{globalSearchQuery}"
                    </span>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {instantResults.matchedJobs.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Work Orders
                        </div>
                        {instantResults.matchedJobs.map((j) => (
                          <button
                            key={j.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              onSelectSearchResult({ kind: 'work_order', jobId: j.id });
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-slate-900">
                                  {j.referenceNumber}
                                </span>
                                <span className="text-slate-700 truncate">{j.description}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {j.site || 'Estate'}
                                {j.assetCode ? ` · ${j.assetCode}` : ''} · {j.status}
                              </div>
                            </div>
                            <span className="text-[10px] font-medium text-[#0F766E] shrink-0">
                              Open
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {instantResults.matchedAssets.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Assets
                        </div>
                        {instantResults.matchedAssets.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              onSelectSearchResult({ kind: 'asset', assetId: a.id });
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-slate-900">
                                  {a.assetCode}
                                </span>
                                <span className="text-slate-700 truncate">
                                  {a.assetDescription}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {a.building || 'Estate'}
                                {a.location ? ` · ${a.location}` : ''}
                                {a.sfg20Code ? ` · SFG20 ${a.sfg20Code}` : ''}
                              </div>
                            </div>
                            <span className="text-[10px] font-medium text-[#0F766E] shrink-0">
                              Asset
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {instantResults.matchedPos.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Purchase Orders
                        </div>
                        {instantResults.matchedPos.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              onSelectSearchResult({ kind: 'po', poId: p.id });
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-slate-900">
                                  {p.poNumber}
                                </span>
                                <span className="text-slate-700 truncate">{p.title}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {p.vendorName} · {p.status.replace('_', ' ')}
                              </div>
                            </div>
                            <span className="text-[10px] font-medium text-[#0F766E] shrink-0">
                              PO
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {instantResults.matchedCallouts.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Callouts
                        </div>
                        {instantResults.matchedCallouts.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              onSelectSearchResult({ kind: 'callout', calloutId: c.id });
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-slate-900">
                                  {c.referenceNumber}
                                </span>
                                <span className="text-slate-700 truncate">
                                  {c.defectDescription}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {c.building} · {c.status}
                              </div>
                            </div>
                            <span className="text-[10px] font-medium text-[#0F766E] shrink-0">
                              Callout
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Controls: Tenant/Site Switcher Pill + Profile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Tenant / Site Switcher Pill */}
            <div ref={siteMenuRef} className="relative">
              <button
                id="tenant-site-switcher-btn"
                type="button"
                onClick={() => setSiteMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs font-medium text-slate-700 transition-colors cursor-pointer max-w-[200px]"
              >
                <Building2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span className="truncate hidden sm:inline">
                  {activeSiteFilter !== 'All'
                    ? activeSiteFilter
                    : activeCompany?.name || 'All Sites'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {siteMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 bg-white border border-[#E2E8F0] rounded-lg m3-elevated-overlay z-50 overflow-hidden py-1.5">
                  {isSuperAdmin && companies.length > 1 && onSelectCompany && (
                    <div className="pb-1.5 mb-1.5 border-b border-[#E2E8F0]">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Switch Tenant Company
                      </div>
                      <div className="max-h-40 overflow-y-auto px-1.5">
                        {companies.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onSelectCompany(c.id);
                              onSiteFilterChange('All');
                              setSiteMenuOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer truncate ${
                              c.id === activeCompany?.id
                                ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                                : 'text-slate-700 hover:bg-[#F8FAFC]'
                            }`}
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Filter by Site / Building
                    </div>
                    <div className="max-h-48 overflow-y-auto px-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSiteFilterChange('All');
                          setSiteMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                          activeSiteFilter === 'All'
                            ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                            : 'text-slate-700 hover:bg-[#F8FAFC]'
                        }`}
                      >
                        All Sites ({buildings.length})
                      </button>
                      {buildings.map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => {
                            onSiteFilterChange(b);
                            setSiteMenuOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer truncate ${
                            activeSiteFilter === b
                              ? 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                              : 'text-slate-700 hover:bg-[#F8FAFC]'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div ref={profileMenuRef} className="relative">
              <button
                id="user-profile-menu-btn"
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="inline-flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-full bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] transition-colors cursor-pointer"
                aria-label="Open user profile menu"
              >
                <span className="w-6 h-6 rounded-full bg-[#0F766E] text-white text-[11px] font-semibold flex items-center justify-center">
                  {userInitials}
                </span>
                <span className="text-xs font-medium text-slate-700 hidden md:inline max-w-[120px] truncate">
                  {userDisplayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-[#E2E8F0] rounded-lg m3-elevated-overlay z-50 overflow-hidden py-1.5">
                  <div className="px-3.5 py-2 border-b border-[#E2E8F0]">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {userDisplayName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {userRoleLabel} · {activeCompany?.name || 'Estate'}
                    </div>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenSyncModal();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-slate-700 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5 text-slate-400" />
                      <span>Cloud Sync &amp; Backup</span>
                    </button>

                    {isLiveDemo && onStartGuidedTour && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onStartGuidedTour();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#0F766E] hover:bg-[#F0FDFA] font-medium cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Interactive Guided Tour</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenUserGuide();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-slate-700 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                      <span>Operations User Guide</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenFrameworkGuide();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-slate-700 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                      <span>SFG20 &amp; BSRIA Standards</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleNavClick('settings');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-slate-700 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      <span>Workspace Settings</span>
                    </button>
                  </div>

                  <div className="border-t border-[#E2E8F0] p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#DC2626] hover:bg-[#FEF2F2] font-medium cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isLiveDemo ? 'Exit Live Demo' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Live SLA Exception Pulse Strip */}
        {pulseStrip}

        {/* Active Workspace Canvas */}
        <main className="flex-1 bg-[#F8FAFC] px-4 lg:px-6 py-5 pb-24 lg:pb-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom-Right + Log Breakdown FAB */}
      <button
        type="button"
        onClick={onLogBreakdown}
        className="lg:hidden fixed right-4 bottom-20 z-30 inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold m3-elevated-overlay cursor-pointer"
        aria-label="Log Breakdown"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        <span>Log Breakdown</span>
      </button>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-5 h-16 px-1"
      >
        {[
          { id: 'home' as WorkspaceNavSection, label: 'Triage', icon: <Inbox className="w-4 h-4" /> },
          { id: 'reactive' as WorkspaceNavSection, label: 'Jobs', icon: <Wrench className="w-4 h-4" /> },
          { id: 'ppm-schedule' as WorkspaceNavSection, label: '52-Wk', icon: <CalendarRange className="w-4 h-4" /> },
          { id: 'po-tracker' as WorkspaceNavSection, label: 'POs', icon: <Receipt className="w-4 h-4" /> },
        ].map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium cursor-pointer ${
                isActive ? 'text-[#0F766E] font-semibold' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-slate-500 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
