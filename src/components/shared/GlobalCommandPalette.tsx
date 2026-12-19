import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Database,
  FileCheck2,
  History,
  Home,
  LifeBuoy,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  TableProperties,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AssetItem, CalloutRecord, ContractorSupplier } from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import type { NavSectionId } from '../../utils/navigationLayout';
import type { RecentWorkspaceItem } from '../../utils/recentItemsStorage';

type PaletteScope = 'all' | 'assets' | 'callouts' | 'reactives' | 'contractors' | 'actions';

interface GlobalCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  contractors: ContractorSupplier[];
  recentItems: RecentWorkspaceItem[];
  onClearRecent: () => void;
  onSelectAsset: (asset: AssetItem) => void;
  onCompleteAssetPpm: (asset: AssetItem) => void;
  onLogCalloutForAsset: (asset: AssetItem) => void;
  onSelectCallout: (callout: CalloutRecord) => void;
  onSelectContractor: (contractor: ContractorSupplier) => void;
  onNavigateToView: (view: NavSectionId | 'customize-nav') => void;
  onOpenNewAsset: () => void;
  onOpenNewCallout: () => void;
  onOpenNewPersonalJob: () => void;
  onOpenEmergencyDirectory: () => void;
  onExportCompliancePdf: () => void;
  onFilterOverdueStatutory: () => void;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isDemoMode: boolean;
}

interface PaletteResultEntry {
  key: string;
  group: 'Recent' | 'Quick Actions' | 'Assets' | 'Contractor Callouts' | 'In-House Reactives' | 'Contractors' | 'Sections';
  title: string;
  subtitle: string;
  meta?: string;
  icon: React.ReactNode;
  onRun: () => void;
  assetForActions?: AssetItem;
}

export const GlobalCommandPalette: React.FC<GlobalCommandPaletteProps> = ({
  isOpen,
  onClose,
  assets,
  callouts,
  reactiveJobs,
  contractors,
  recentItems,
  onClearRecent,
  onSelectAsset,
  onCompleteAssetPpm,
  onLogCalloutForAsset,
  onSelectCallout,
  onSelectContractor,
  onNavigateToView,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenNewPersonalJob,
  onOpenEmergencyDirectory,
  onExportCompliancePdf,
  onFilterOverdueStatutory,
  isAdmin,
  isSuperAdmin,
  isDemoMode,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<PaletteScope>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setScope('all');
    setActiveIndex(0);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen]);

  const physicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent),
    [assets]
  );

  const assetById = useMemo(() => {
    const map = new Map<string, AssetItem>();
    for (const asset of physicalAssets) map.set(asset.id, asset);
    return map;
  }, [physicalAssets]);

  const calloutById = useMemo(() => {
    const map = new Map<string, CalloutRecord>();
    for (const c of callouts) map.set(c.id, c);
    return map;
  }, [callouts]);

  const contractorById = useMemo(() => {
    const map = new Map<string, ContractorSupplier>();
    for (const c of contractors) map.set(c.id, c);
    return map;
  }, [contractors]);

  const quickActions: PaletteResultEntry[] = useMemo(
    () => [
      {
        key: 'action-new-asset',
        group: 'Quick Actions',
        title: 'Register New Plant Asset',
        subtitle: 'Open asset creation window with SFG20 & BSRIA fields',
        meta: 'Create',
        icon: <Plus className="w-4 h-4 text-[#EA580C]" />,
        onRun: () => {
          onClose();
          onOpenNewAsset();
        },
      },
      {
        key: 'action-new-callout',
        group: 'Quick Actions',
        title: 'Log Contractor Callout',
        subtitle: 'Dispatch specialist contractor or in-house breakdown ticket',
        meta: 'Create',
        icon: <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        onRun: () => {
          onClose();
          onOpenNewCallout();
        },
      },
      {
        key: 'action-new-personal-job',
        group: 'Quick Actions',
        title: 'Add Personal Job to My Jobs Board',
        subtitle: 'Create a tracked task card linked to a building or asset',
        meta: 'Create',
        icon: <ClipboardList className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
        onRun: () => {
          onClose();
          onOpenNewPersonalJob();
        },
      },
      {
        key: 'action-overdue-statutory',
        group: 'Quick Actions',
        title: 'Filter Overdue Statutory PPMs',
        subtitle: 'Jump straight to Statutory SFG20 plant currently overdue',
        meta: 'Triage',
        icon: <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        onRun: () => {
          onClose();
          onFilterOverdueStatutory();
        },
      },
      {
        key: 'action-emergency-directory',
        group: 'Quick Actions',
        title: 'Open 24/7 Emergency Contractor Directory',
        subtitle: 'Trade-filtered out-of-hours callout numbers and SLA tiers',
        meta: 'Dispatch',
        icon: <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        onRun: () => {
          onClose();
          onOpenEmergencyDirectory();
        },
      },
      {
        key: 'action-export-pdf',
        group: 'Quick Actions',
        title: 'Download Board Compliance PDF Audit Pack',
        subtitle: 'Generate formatted SFG20 & BSRIA compliance summary',
        meta: 'Export',
        icon: <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onRun: () => {
          onClose();
          onExportCompliancePdf();
        },
      },
    ],
    [
      onClose,
      onOpenNewAsset,
      onOpenNewCallout,
      onOpenNewPersonalJob,
      onFilterOverdueStatutory,
      onOpenEmergencyDirectory,
      onExportCompliancePdf,
    ]
  );

  const sectionShortcuts: PaletteResultEntry[] = useMemo(() => {
    const items: Array<{
      id: NavSectionId | 'customize-nav';
      title: string;
      subtitle: string;
      icon: React.ReactNode;
      hidden?: boolean;
    }> = [
      { id: 'home', title: 'Home Dashboard', subtitle: 'Daily command view & overdue queue', icon: <Home className="w-4 h-4 text-[#EA580C]" /> },
      { id: 'table', title: 'Asset Register', subtitle: 'Searchable multi-building plant register & QR passports', icon: <TableProperties className="w-4 h-4 text-[#EA580C]" /> },
      { id: 'ppm-schedule', title: '12-Month PPM Schedule', subtitle: 'Contractor board, calendar grid & 12-month matrix', icon: <CalendarRange className="w-4 h-4 text-[#EA580C]" /> },
      { id: 'reactive', title: 'In-House Reactives', subtitle: 'Reported → Ongoing → Completed dispatch board', icon: <Wrench className="w-4 h-4 text-teal-600 dark:text-teal-400" /> },
      { id: 'callouts', title: 'Contractor Callouts', subtitle: 'Specialist breakdown tickets & QR fault studio', icon: <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400" /> },
      { id: 'audit-trail', title: 'Maintenance & Callout Audit Trail', subtitle: 'Rank repeat-fault problem assets across PPMs, Callouts & Reactives', icon: <ClipboardCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" /> },
      { id: 'my-jobs', title: 'My Jobs Kanban Board', subtitle: '4-stage personal task tracker', icon: <ClipboardList className="w-4 h-4 text-slate-600 dark:text-slate-300" /> },
      { id: 'risk-intelligence', title: 'Risk & Compliance', subtitle: 'SFG20 KPIs & clickable BSRIA Building heatmap', icon: <Activity className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> },
      { id: 'contractors', title: 'Contractors & Suppliers', subtitle: 'Approved vendor directory, SLAs & linked assets', icon: <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
      { id: 'occupant-portal', title: 'Occupant Fault Portal & QR Studio', subtitle: 'Public fault intake QR posters & tracker', icon: <Smartphone className="w-4 h-4 text-[#EA580C]" /> },
      { id: 'data-hub', title: 'Data Hub', subtitle: 'Spreadsheet imports, templates & scoped audit packs', icon: <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
      { id: 'changelog', title: 'Audit Change Log', subtitle: 'Timestamped workspace activity stream', icon: <History className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
      { id: 'helpdesk', title: 'Helpdesk & Section Reference', subtitle: 'Guides and annotated screenshots for every button', icon: <LifeBuoy className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
      { id: 'customize-nav', title: 'Customize Navigation Bar', subtitle: 'Drag & drop tabs between Main Bar & More menu', icon: <SlidersHorizontal className="w-4 h-4 text-[#EA580C]" /> },
      { id: 'users', title: 'Users & Access Roles', subtitle: 'Authorized company team members & 6-digit PINs', icon: <UserCog className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />, hidden: isDemoMode || !isAdmin },
      { id: 'companies', title: 'Companies Management', subtitle: 'Multi-company workspaces & provisioning', icon: <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />, hidden: isDemoMode || !isSuperAdmin },
    ];

    return items
      .filter((item) => !item.hidden)
      .map((item) => ({
        key: `section-${item.id}`,
        group: 'Sections' as const,
        title: item.title,
        subtitle: item.subtitle,
        meta: 'Go to',
        icon: item.icon,
        onRun: () => {
          onClose();
          onNavigateToView(item.id);
        },
      }));
  }, [isDemoMode, isAdmin, isSuperAdmin, onClose, onNavigateToView]);

  const { results, elapsedMs } = useMemo(() => {
    const start = performance.now();
    const q = query.trim().toLowerCase();
    const list: PaletteResultEntry[] = [];

    if (!q) {
      if (scope === 'all' && recentItems.length > 0) {
        for (const item of recentItems) {
          if (item.kind === 'asset') {
            const liveAsset = assetById.get(item.id);
            if (!liveAsset) continue;
            list.push({
              key: `recent-asset-${item.id}`,
              group: 'Recent',
              title: `${liveAsset.assetCode} · ${liveAsset.assetDescription}`,
              subtitle: `${liveAsset.building}${liveAsset.location ? ` · ${liveAsset.location}` : ''} · ${liveAsset.sfg20Tier}`,
              meta: 'Asset',
              icon: <Clock className="w-4 h-4 text-slate-400" />,
              assetForActions: liveAsset,
              onRun: () => {
                onClose();
                onSelectAsset(liveAsset);
              },
            });
          } else if (item.kind === 'callout') {
            const liveCallout = calloutById.get(item.id);
            if (!liveCallout) continue;
            list.push({
              key: `recent-callout-${item.id}`,
              group: 'Recent',
              title: `${liveCallout.referenceNumber || 'Callout'} · ${liveCallout.assetDescription || liveCallout.defectDescription}`,
              subtitle: `${liveCallout.building} · ${liveCallout.contractorName} · ${liveCallout.priority}`,
              meta: 'Callout',
              icon: <Clock className="w-4 h-4 text-slate-400" />,
              onRun: () => {
                onClose();
                onSelectCallout(liveCallout);
              },
            });
          } else if (item.kind === 'contractor') {
            const liveContractor = contractorById.get(item.id);
            if (!liveContractor) continue;
            list.push({
              key: `recent-contractor-${item.id}`,
              group: 'Recent',
              title: liveContractor.companyName,
              subtitle: `${liveContractor.tradeCategory} · ${liveContractor.emergencyPhone || liveContractor.officePhone || 'Directory'}`,
              meta: 'Contractor',
              icon: <Clock className="w-4 h-4 text-slate-400" />,
              onRun: () => {
                onClose();
                onSelectContractor(liveContractor);
              },
            });
          }
        }
      }

      if (scope === 'all' || scope === 'actions') {
        list.push(...quickActions);
      }
      if (scope === 'assets') {
        for (const asset of physicalAssets.slice(0, 10)) {
          list.push({
            key: `asset-${asset.id}`,
            group: 'Assets',
            title: `${asset.assetCode} · ${asset.assetDescription}`,
            subtitle: `${asset.building}${asset.location ? ` · ${asset.location}` : ''} · ${asset.sfg20Tier} · Due ${asset.nextDueDate || 'TBD'}`,
            meta: asset.bsriaRisk,
            icon: <TableProperties className="w-4 h-4 text-[#EA580C]" />,
            assetForActions: asset,
            onRun: () => {
              onClose();
              onSelectAsset(asset);
            },
          });
        }
      }
      if (scope === 'callouts') {
        for (const callout of callouts.slice(0, 10)) {
          list.push({
            key: `callout-${callout.id}`,
            group: 'Contractor Callouts',
            title: `${callout.referenceNumber || 'Callout'} · ${callout.assetDescription || callout.defectDescription}`,
            subtitle: `${callout.building} · ${callout.contractorName} · ${callout.priority}`,
            meta: callout.status === 'closed' ? 'Resolved' : callout.status === 'ongoing' ? 'Ongoing' : 'Active',
            icon: <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
            onRun: () => {
              onClose();
              onSelectCallout(callout);
            },
          });
        }
      }
      if (scope === 'reactives') {
        for (const job of reactiveJobs.slice(0, 10)) {
          list.push({
            key: `reactive-${job.id}`,
            group: 'In-House Reactives',
            title: `${job.referenceNumber} · ${job.description}`,
            subtitle: `${job.site} · ${job.category} · ${job.assignedEngineerName || 'Unassigned'}`,
            meta: job.urgency,
            icon: <Wrench className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
            onRun: () => {
              onClose();
              onNavigateToView('reactive');
            },
          });
        }
      }
      if (scope === 'contractors') {
        for (const contractor of contractors.slice(0, 10)) {
          list.push({
            key: `contractor-${contractor.id}`,
            group: 'Contractors',
            title: contractor.companyName,
            subtitle: `${contractor.tradeCategory} · ${contractor.slaLevel || 'Standard SLA'} · ${contractor.emergencyPhone || contractor.officePhone || 'No phone'}`,
            meta: 'Passport',
            icon: <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
            onRun: () => {
              onClose();
              onSelectContractor(contractor);
            },
          });
        }
      }

      return { results: list, elapsedMs: Math.max(0.05, performance.now() - start) };
    }

    // Search Assets
    if (scope === 'all' || scope === 'assets') {
      const matchedAssets = physicalAssets
        .filter(
          (a) =>
            (a.assetCode || '').toLowerCase().includes(q) ||
            (a.assetDescription || '').toLowerCase().includes(q) ||
            (a.building || '').toLowerCase().includes(q) ||
            (a.location || '').toLowerCase().includes(q) ||
            (a.assetSystem || '').toLowerCase().includes(q) ||
            (a.assignedTo || '').toLowerCase().includes(q) ||
            (a.sfg20Tier || '').toLowerCase().includes(q)
        )
        .slice(0, scope === 'assets' ? 14 : 6);

      for (const asset of matchedAssets) {
        list.push({
          key: `asset-${asset.id}`,
          group: 'Assets',
          title: `${asset.assetCode} · ${asset.assetDescription}`,
          subtitle: `${asset.building}${asset.location ? ` · ${asset.location}` : ''} · ${asset.sfg20Tier} · Due ${asset.nextDueDate || 'TBD'}`,
          meta: asset.bsriaRisk,
          icon: <TableProperties className="w-4 h-4 text-[#EA580C]" />,
          assetForActions: asset,
          onRun: () => {
            onClose();
            onSelectAsset(asset);
          },
        });
      }
    }

    // Search Contractor Callouts
    if (scope === 'all' || scope === 'callouts') {
      const matchedCallouts = callouts
        .filter(
          (c) =>
            (c.referenceNumber || '').toLowerCase().includes(q) ||
            (c.assetDescription || '').toLowerCase().includes(q) ||
            (c.defectDescription || '').toLowerCase().includes(q) ||
            (c.building || '').toLowerCase().includes(q) ||
            (c.contractorName || '').toLowerCase().includes(q) ||
            (c.priority || '').toLowerCase().includes(q)
        )
        .slice(0, scope === 'callouts' ? 14 : 4);

      for (const callout of matchedCallouts) {
        list.push({
          key: `callout-${callout.id}`,
          group: 'Contractor Callouts',
          title: `${callout.referenceNumber || 'Callout'} · ${callout.assetDescription || callout.defectDescription}`,
          subtitle: `${callout.building} · ${callout.contractorName} · ${callout.priority}`,
          meta: callout.status === 'closed' ? 'Resolved' : callout.status === 'ongoing' ? 'Ongoing' : 'Active',
          icon: <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
          onRun: () => {
            onClose();
            onSelectCallout(callout);
          },
        });
      }
    }

    // Search In-House Reactive Jobs
    if (scope === 'all' || scope === 'reactives') {
      const matchedReactives = reactiveJobs
        .filter(
          (j) =>
            (j.referenceNumber || '').toLowerCase().includes(q) ||
            (j.description || '').toLowerCase().includes(q) ||
            (j.site || '').toLowerCase().includes(q) ||
            (j.category || '').toLowerCase().includes(q) ||
            (j.assignedEngineerName || '').toLowerCase().includes(q) ||
            (j.urgency || '').toLowerCase().includes(q)
        )
        .slice(0, scope === 'reactives' ? 14 : 4);

      for (const job of matchedReactives) {
        list.push({
          key: `reactive-${job.id}`,
          group: 'In-House Reactives',
          title: `${job.referenceNumber} · ${job.description}`,
          subtitle: `${job.site} · ${job.category} · ${job.assignedEngineerName || 'Open Queue'}`,
          meta: job.urgency,
          icon: <Wrench className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
          onRun: () => {
            onClose();
            onNavigateToView('reactive');
          },
        });
      }
    }

    // Search Contractors
    if (scope === 'all' || scope === 'contractors') {
      const matchedContractors = contractors
        .filter(
          (c) =>
            (c.companyName || '').toLowerCase().includes(q) ||
            (c.tradeCategory || '').toLowerCase().includes(q) ||
            (c.emergencyPhone || '').toLowerCase().includes(q) ||
            (c.officePhone || '').toLowerCase().includes(q) ||
            (c.slaLevel || '').toLowerCase().includes(q)
        )
        .slice(0, scope === 'contractors' ? 14 : 4);

      for (const contractor of matchedContractors) {
        list.push({
          key: `contractor-${contractor.id}`,
          group: 'Contractors',
          title: contractor.companyName,
          subtitle: `${contractor.tradeCategory} · ${contractor.slaLevel || 'Standard SLA'} · ${contractor.emergencyPhone || contractor.officePhone || 'No phone'}`,
          meta: 'Passport',
          icon: <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
          onRun: () => {
            onClose();
            onSelectContractor(contractor);
          },
        });
      }
    }

    // Search Quick Actions & Sections
    if (scope === 'all' || scope === 'actions') {
      for (const action of quickActions) {
        if (
          action.title.toLowerCase().includes(q) ||
          action.subtitle.toLowerCase().includes(q)
        ) {
          list.push(action);
        }
      }
      for (const section of sectionShortcuts) {
        if (
          section.title.toLowerCase().includes(q) ||
          section.subtitle.toLowerCase().includes(q)
        ) {
          list.push(section);
        }
      }
    }

    return { results: list, elapsedMs: Math.max(0.05, performance.now() - start) };
  }, [
    query,
    scope,
    recentItems,
    assetById,
    calloutById,
    contractorById,
    physicalAssets,
    callouts,
    reactiveJobs,
    contractors,
    quickActions,
    sectionShortcuts,
    onClose,
    onSelectAsset,
    onSelectCallout,
    onSelectContractor,
    onNavigateToView,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (event.key === 'Enter' && results[activeIndex]) {
        event.preventDefault();
        results[activeIndex].onRun();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, activeIndex, onClose]);

  if (!isOpen) return null;

  const groupedResults: Array<{ group: PaletteResultEntry['group']; entries: Array<{ entry: PaletteResultEntry; flatIndex: number }> }> = [];
  let runningIdx = 0;
  for (const entry of results) {
    let bucket = groupedResults.find((g) => g.group === entry.group);
    if (!bucket) {
      bucket = { group: entry.group, entries: [] };
      groupedResults.push(bucket);
    }
    bucket.entries.push({ entry, flatIndex: runningIdx });
    runningIdx += 1;
  }

  const scopeTabs: Array<{ id: PaletteScope; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'assets', label: `Assets (${physicalAssets.length})` },
    { id: 'callouts', label: `Callouts (${callouts.length})` },
    { id: 'reactives', label: `Reactives (${reactiveJobs.length})` },
    { id: 'contractors', label: `Contractors (${contractors.length})` },
    { id: 'actions', label: 'Actions' },
  ];

  return (
    <div
      id="global-command-palette-overlay"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label="Global Estates Search and Command Palette"
      onClick={onClose}
    >
      <div
        id="global-command-palette-dialog"
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-[#EA580C] shrink-0" />
          <input
            ref={inputRef}
            id="global-command-palette-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assets, PPMs, callouts, reactives, contractors, or jump to any view..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="px-2 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Scope Filter Tabs */}
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
          {scopeTabs.map((tab) => {
            const isActive = scope === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results Stream */}
        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
          {groupedResults.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No matching records for &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try an asset code, building name, contractor, callout reference, or switch scope above.
              </p>
            </div>
          ) : (
            groupedResults.map(({ group, entries }) => (
              <div key={group} className="space-y-1">
                <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  <span>{group}</span>
                  {group === 'Recent' && (
                    <button
                      type="button"
                      onClick={onClearRecent}
                      className="text-[10px] font-medium normal-case text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Clear recent
                    </button>
                  )}
                </div>

                {entries.map(({ entry, flatIndex }) => {
                  const isFocused = flatIndex === activeIndex;
                  return (
                    <div
                      key={entry.key}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      className={`group flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg transition-colors ${
                        isFocused
                          ? 'bg-slate-100 dark:bg-slate-800/90'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={entry.onRun}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
                          {entry.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {entry.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {entry.subtitle}
                          </div>
                        </div>
                      </button>

                      {/* End-to-End Inline Asset Shortcuts (Complete PPM & Log Callout) */}
                      {entry.assetForActions ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onClose();
                              onCompleteAssetPpm(entry.assetForActions!);
                            }}
                            title={`Mark PPM complete for ${entry.assetForActions.assetCode}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span className="hidden sm:inline">Done PPM</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onClose();
                              onLogCalloutForAsset(entry.assetForActions!);
                            }}
                            title={`Log callout linked to ${entry.assetForActions.assetCode}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <PhoneCall className="w-3 h-3" />
                            <span className="hidden sm:inline">Callout</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={entry.onRun}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 cursor-pointer"
                        >
                          {entry.meta && <span>{entry.meta}</span>}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Telemetry & Keyboard Legend */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <div className="font-mono tabular-nums">
            {results.length} results · {elapsedMs < 1 ? `${elapsedMs.toFixed(2)} ms` : `${elapsedMs.toFixed(1)} ms`}
          </div>
        </div>
      </div>
    </div>
  );
};
