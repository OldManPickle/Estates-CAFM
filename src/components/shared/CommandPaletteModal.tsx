import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  History,
  LayoutDashboard,
  Moon,
  PhoneCall,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  Sun,
  TableProperties,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { SystemIconAvatar } from '../../utils/visualSystemIcons';
import { getDocumentExpiryStatus } from '../../services/documentVaultService';
import { formatGbp, PURCHASE_ORDER_STATUS_META } from '../../services/jobCostingService';
import { SlideOverDrawer } from './SlideOverDrawer';

export interface CommandPaletteItem {
  id: string;
  group: 'Quick Actions' | 'Navigate' | 'Plant Assets' | 'PPM Regimes' | 'Certificate Vault' | 'Purchase Orders' | 'Contractors' | 'Open Callouts & Jobs';
  title: string;
  subtitle: string;
  badge?: string;
  badgeTone?: 'rose' | 'amber' | 'emerald' | 'slate' | 'teal';
  icon?: React.ReactNode;
  keywords?: string;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: AssetItem[];
  ppmRegimes: AssetPpmRegime[];
  documents: ComplianceDocument[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  purchaseOrders?: PurchaseOrderRecord[];
  isDarkTheme: boolean;
  onToggleTheme?: () => void;
  onNavigateView: (
    view:
      | 'home'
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
      | 'data-hub'
  ) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onCompleteRegime?: (asset: AssetItem, regime: AssetPpmRegime) => void;
  onOpenContractorPassport: (contractor: ContractorSupplier) => void;
  onOpenCalloutDetail: (callout: CalloutRecord) => void;
  onOpenNewAsset: () => void;
  onOpenNewCallout: () => void;
  onOpenNewPo?: () => void;
  onEditPo?: (po: PurchaseOrderRecord) => void;
  onOpenEmergencyDirectory: () => void;
}

const BADGE_TONE_CLASS: Record<NonNullable<CommandPaletteItem['badgeTone']>, string> = {
  rose: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
  amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
  teal: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800/70',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export function filterCommandPaletteItems(
  items: CommandPaletteItem[],
  query: string
): CommandPaletteItem[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return items;
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = `${item.title} ${item.subtitle} ${item.group} ${item.badge || ''} ${item.keywords || ''}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  assets,
  ppmRegimes,
  documents,
  contractors,
  callouts,
  reactiveJobs,
  purchaseOrders = [],
  isDarkTheme,
  onToggleTheme,
  onNavigateView,
  onOpenAssetPassport,
  onCompleteRegime,
  onOpenContractorPassport,
  onOpenCalloutDetail,
  onOpenNewAsset,
  onOpenNewCallout,
  onOpenNewPo,
  onEditPo,
  onOpenEmergencyDirectory,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);

  const assetById = useMemo(() => {
    const map = new Map<string, AssetItem>();
    for (const a of assets) map.set(a.id, a);
    return map;
  }, [assets]);

  const allItems = useMemo<CommandPaletteItem[]>(() => {
    const closeAndRun = (fn: () => void) => () => {
      onClose();
      fn();
    };

    const quickActions: CommandPaletteItem[] = [
      {
        id: 'act-new-asset',
        group: 'Quick Actions',
        title: 'Register New Plant Asset',
        subtitle: 'Add equipment with SFG20 schedule & QR passport',
        badge: 'Create',
        badgeTone: 'teal',
        icon: <Plus className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        keywords: 'add create equipment new plant',
        onSelect: closeAndRun(onOpenNewAsset),
      },
      {
        id: 'act-new-callout',
        group: 'Quick Actions',
        title: 'Log Reactive Job / Contractor Callout',
        subtitle: 'Dispatch in-house engineer or external specialist',
        badge: 'Dispatch',
        badgeTone: 'amber',
        icon: <PhoneCall className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        keywords: 'breakdown fault repair emergency callout',
        onSelect: closeAndRun(onOpenNewCallout),
      },
      ...(onOpenNewPo
        ? [
            {
              id: 'act-new-po',
              group: 'Quick Actions' as const,
              title: 'Raise Purchase Order / Upload Job Costing',
              subtitle: 'Create in-app PO or upload external Finance PO, quote or invoice',
              badge: 'Finance',
              badgeTone: 'emerald' as const,
              icon: <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
              keywords: 'po purchase order quote invoice cost budget vat',
              onSelect: closeAndRun(onOpenNewPo),
            },
          ]
        : []),
      {
        id: 'act-emergency',
        group: 'Quick Actions',
        title: 'Open 24/7 Emergency Contractor Directory',
        subtitle: 'Out-of-hours escalation numbers & SLA cover',
        badge: '24/7',
        badgeTone: 'rose',
        icon: <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        keywords: 'urgent phone emergency out of hours',
        onSelect: closeAndRun(onOpenEmergencyDirectory),
      },
      ...(onToggleTheme
        ? [
            {
              id: 'act-theme',
              group: 'Quick Actions' as const,
              title: isDarkTheme ? 'Switch to Light Appearance' : 'Switch to Dark Appearance',
              subtitle: 'Toggle workspace colour theme',
              badge: isDarkTheme ? 'Light' : 'Dark',
              badgeTone: 'slate' as const,
              icon: isDarkTheme ? (
                <Sun className="w-4 h-4 text-amber-500" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              ),
              keywords: 'theme dark light appearance mode',
              onSelect: closeAndRun(onToggleTheme),
            },
          ]
        : []),
    ];

    const navItems: CommandPaletteItem[] = [
      {
        id: 'nav-home',
        group: 'Navigate',
        title: 'Home Overview & Work Hub',
        subtitle: 'Building health cards, SLA progress & daily triage',
        icon: <LayoutDashboard className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
        onSelect: closeAndRun(() => onNavigateView('home')),
      },
      {
        id: 'nav-table',
        group: 'Navigate',
        title: 'Asset Register',
        subtitle: `${assets.filter((a) => !a.isVirtualParent).length} physical plant assets`,
        icon: <TableProperties className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
        onSelect: closeAndRun(() => onNavigateView('table')),
      },
      {
        id: 'nav-ppm',
        group: 'Navigate',
        title: 'Monthly PPM Schedule',
        subtitle: 'Rolling 12-month board, calendar & SFG20 regimes',
        icon: <CalendarRange className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
        onSelect: closeAndRun(() => onNavigateView('ppm-schedule')),
      },
      {
        id: 'nav-vault',
        group: 'Navigate',
        title: 'Certificate & Document Vault',
        subtitle: `${documents.length} stored statutory certificates, RAMS & policies`,
        icon: <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        keywords: 'cp15 loler eicr l8 bafe pdf',
        onSelect: closeAndRun(() => onNavigateView('document-vault')),
      },
      {
        id: 'nav-job-costing',
        group: 'Navigate',
        title: 'Job Costing & Purchase Orders',
        subtitle: `${purchaseOrders.length} purchase orders, budgets & contractor invoices`,
        icon: <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        keywords: 'finance po budget invoice quote sage xero vat tco spend',
        onSelect: closeAndRun(() => onNavigateView('job-costing')),
      },
      {
        id: 'nav-reactive',
        group: 'Navigate',
        title: 'Reactive Breakdowns',
        subtitle: `${reactiveJobs.filter((j) => j.status !== 'completed').length} open in-house jobs`,
        icon: <Wrench className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
        onSelect: closeAndRun(() => onNavigateView('reactive')),
      },
      {
        id: 'nav-contractors',
        group: 'Navigate',
        title: 'Contractors & Suppliers',
        subtitle: `${contractors.length} approved service partners`,
        icon: <Users className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
        onSelect: closeAndRun(() => onNavigateView('contractors')),
      },
      {
        id: 'nav-audit',
        group: 'Navigate',
        title: 'Maintenance Audit Trail',
        subtitle: 'Repeat-fault intelligence & complete history',
        icon: <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
        onSelect: closeAndRun(() => onNavigateView('audit-trail')),
      },
    ];

    const trimmed = query.trim();

    // Only hydrate heavy record lists when searching or show top priority items when empty
    const assetItems: CommandPaletteItem[] = assets
      .filter((a) => !a.isVirtualParent)
      .map((asset) => {
        const isOverdue = Boolean(asset.nextDueDate && asset.nextDueDate < todayIso);
        return {
          id: `asset-${asset.id}`,
          group: 'Plant Assets',
          title: `${asset.assetCode} — ${asset.assetDescription}`,
          subtitle: `${asset.building || 'Site-wide'}${asset.location ? ` · ${asset.location}` : ''} · ${asset.assetSystem}`,
          badge: isOverdue ? 'Overdue' : asset.sfg20Tier,
          badgeTone: isOverdue
            ? 'rose'
            : asset.sfg20Tier === 'Statutory'
            ? 'amber'
            : 'slate',
          icon: (
            <SystemIconAvatar
              assetSystem={asset.assetSystem}
              assetDescription={asset.assetDescription}
              size="sm"
            />
          ),
          keywords: `${asset.sfg20Code || ''} ${asset.assignedTo || ''} ${asset.bsriaRisk}`,
          onSelect: closeAndRun(() => onOpenAssetPassport(asset)),
        };
      });

    const regimeItems: CommandPaletteItem[] = ppmRegimes
      .filter((r) => r.active)
      .map((regime) => {
        const parent = assetById.get(regime.assetId);
        const isOverdue = Boolean(regime.nextDueDate && regime.nextDueDate < todayIso);
        return {
          id: `regime-${regime.id}`,
          group: 'PPM Regimes',
          title: `${regime.regimeName}${parent ? ` · ${parent.assetCode}` : ''}`,
          subtitle: `${regime.frequency} · ${regime.assignedTo || 'Unassigned'} · Due ${regime.nextDueDate || 'TBD'}`,
          badge: isOverdue ? 'Overdue' : regime.frequency,
          badgeTone: isOverdue ? 'rose' : 'teal',
          icon: <ClipboardCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
          keywords: `${parent?.assetDescription || ''} ${parent?.building || ''} ${regime.sfg20ScheduleCode || ''}`,
          onSelect: closeAndRun(() => {
            if (parent && onCompleteRegime) {
              onCompleteRegime(parent, regime);
            } else if (parent) {
              onOpenAssetPassport(parent);
            } else {
              onNavigateView('ppm-schedule');
            }
          }),
        };
      });

    const docItems: CommandPaletteItem[] = documents.map((doc) => {
      const status = getDocumentExpiryStatus(doc.expiryDate);
      return {
        id: `doc-${doc.id}`,
        group: 'Certificate Vault',
        title: doc.title,
        subtitle: `${doc.certificateType || doc.category}${doc.assetCode ? ` · ${doc.assetCode}` : ''}${doc.expiryDate ? ` · Exp ${doc.expiryDate}` : ''}`,
        badge:
          status === 'expired'
            ? 'Expired'
            : status === 'expiring_30d'
            ? 'Expiring ≤30d'
            : 'Valid',
        badgeTone:
          status === 'expired'
            ? 'rose'
            : status === 'expiring_30d'
            ? 'amber'
            : 'emerald',
        icon: <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        keywords: `${doc.certificateNumber || ''} ${doc.fileName} ${doc.building || ''} ${doc.contractorName || ''}`,
        onSelect: closeAndRun(() => onNavigateView('document-vault')),
      };
    });

    const poItems: CommandPaletteItem[] = purchaseOrders.map((po) => {
      const meta = PURCHASE_ORDER_STATUS_META[po.status];
      return {
        id: `po-${po.id}`,
        group: 'Purchase Orders',
        title: `${po.poNumber} — ${po.title}`,
        subtitle: `${po.contractorName} · ${formatGbp(po.grossAmount)}${po.building ? ` · ${po.building}` : ''}`,
        badge: meta.label,
        badgeTone:
          po.status === 'pending_approval'
            ? 'amber'
            : po.status === 'paid'
            ? 'emerald'
            : po.status === 'rejected'
            ? 'rose'
            : 'teal',
        icon: <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        keywords: `${po.externalPoReference || ''} ${po.invoiceNumber || ''} ${po.assetCode || ''} ${po.costCodeLabel || ''}`,
        onSelect: closeAndRun(() => {
          if (onEditPo) {
            onEditPo(po);
          } else {
            onNavigateView('job-costing');
          }
        }),
      };
    });

    const contractorItems: CommandPaletteItem[] = contractors.map((c) => ({
      id: `contractor-${c.id}`,
      group: 'Contractors',
      title: c.companyName,
      subtitle: `${c.tradeCategory}${c.primaryContactName ? ` · ${c.primaryContactName}` : ''}`,
      badge: c.status,
      badgeTone: c.status === 'Active' ? 'emerald' : 'slate',
      icon: <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />,
      keywords: `${c.email} ${c.emergencyPhone} ${c.accountNumber}`,
      onSelect: closeAndRun(() => onOpenContractorPassport(c)),
    }));

    const calloutItems: CommandPaletteItem[] = callouts
      .filter((c) => c.status !== 'closed')
      .map((c) => ({
        id: `callout-${c.id}`,
        group: 'Open Callouts & Jobs',
        title: `${c.referenceNumber} — ${c.defectDescription}`,
        subtitle: `${c.contractorName || 'In-House'}${c.building ? ` · ${c.building}` : ''}`,
        badge: c.priority,
        badgeTone: c.priority === 'Emergency' || c.priority === 'Urgent' ? 'rose' : 'amber',
        icon: <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        keywords: `${c.assetCode || ''} ${c.location || ''}`,
        onSelect: closeAndRun(() => onOpenCalloutDetail(c)),
      }));

    if (!trimmed) {
      return [
        ...quickActions,
        ...navItems,
        ...assetItems.slice(0, 4),
        ...regimeItems.slice(0, 3),
        ...poItems.slice(0, 2),
      ];
    }

    return [
      ...quickActions,
      ...navItems,
      ...poItems,
      ...assetItems,
      ...regimeItems,
      ...docItems,
      ...contractorItems,
      ...calloutItems,
    ];
  }, [
    assetById,
    assets,
    callouts,
    contractors,
    documents,
    isDarkTheme,
    onClose,
    onCompleteRegime,
    onEditPo,
    onNavigateView,
    onOpenAssetPassport,
    onOpenCalloutDetail,
    onOpenContractorPassport,
    onOpenEmergencyDirectory,
    onOpenNewAsset,
    onOpenNewCallout,
    onOpenNewPo,
    onToggleTheme,
    ppmRegimes,
    purchaseOrders,
    query,
    reactiveJobs,
    todayIso,
  ]);

  const filteredItems = useMemo(() => {
    const matched = filterCommandPaletteItems(allItems, query);
    return matched.slice(0, 36);
  }, [allItems, query]);

  // Clamp selectedIndex when list shrinks
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation inside modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length === 0
            ? 0
            : (prev - 1 + filteredItems.length) % filteredItems.length
        );
        return;
      }
      if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        filteredItems[selectedIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredItems, isOpen, onClose, selectedIndex]);

  // Keep active row scrolled into view
  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-cmd-index="${selectedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  if (!isOpen) return null;

  // Group filtered results while preserving flat keyboard index
  const groupedSections: Array<{
    group: CommandPaletteItem['group'];
    entries: Array<{ item: CommandPaletteItem; flatIndex: number }>;
  }> = [];
  const groupIndexMap = new Map<CommandPaletteItem['group'], number>();

  filteredItems.forEach((item, flatIndex) => {
    const existingIdx = groupIndexMap.get(item.group);
    if (existingIdx !== undefined) {
      groupedSections[existingIdx].entries.push({ item, flatIndex });
    } else {
      groupIndexMap.set(item.group, groupedSections.length);
      groupedSections.push({ group: item.group, entries: [{ item, flatIndex }] });
    }
  });

  return (
    <SlideOverDrawer
      id="global-command-palette-overlay"
      panelId="global-command-palette-card"
      isOpen={isOpen}
      onClose={onClose}
      closeOnEscape={false}
      size="xl"
      zIndexClass="z-[85]"
      ariaLabel="Global Quick Jump and Search"
    >
      {/* Drawer Header */}
      <header className="px-5 py-3.5 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
            <Search className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-blue-300 font-semibold uppercase">
              QUICK JUMP &amp; SEARCH
            </div>
            <h2 className="text-sm font-bold text-white tracking-tight truncate">
              Command Palette
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          aria-label="Close Quick Jump"
          title="Close (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Search Input Header */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
        <Search className="w-4.5 h-4.5 text-slate-400 dark:text-slate-500 shrink-0" />
        <input
          ref={inputRef}
          id="command-palette-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Jump to any asset code, PPM regime, certificate, contractor, or view..."
          className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <kbd className="cafm-kbd text-slate-500 dark:text-slate-400 hidden sm:inline-block shrink-0">
          ESC
        </kbd>
      </div>

      {/* Grouped Results */}
      <div ref={listRef} className="overflow-y-auto flex-1 p-3 space-y-3">
        {groupedSections.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 mx-auto flex items-center justify-center text-slate-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No matching records for &ldquo;{query}&rdquo;
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try searching by asset code (e.g. BLR, FIR, WTR), building name, certificate type, or contractor.
            </p>
          </div>
        ) : (
          groupedSections.map((section) => (
            <div key={section.group} className="space-y-1">
              <div className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.group}
              </div>
              <div className="space-y-0.5">
                {section.entries.map(({ item, flatIndex }) => {
                  const isSelected = flatIndex === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cmd-index={flatIndex}
                      onMouseEnter={() => setSelectedIndex(flatIndex)}
                      onClick={item.onSelect}
                      className={`w-full text-left flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-950 dark:text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-slate-100/80 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-center shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${
                              BADGE_TONE_CLASS[item.badgeTone || 'slate']
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        {isSelected && (
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Hints */}
      <footer className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="cafm-kbd">↑</kbd>
            <kbd className="cafm-kbd">↓</kbd>
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="cafm-kbd">↵</kbd>
            <span>Open</span>
          </span>
        </div>
        <span className="font-mono tabular-nums">
          {filteredItems.length} result{filteredItems.length === 1 ? '' : 's'}
        </span>
      </footer>
    </SlideOverDrawer>
  );
};
