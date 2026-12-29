import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Building2,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  FileBadge2,
  FileCheck2,
  FileText,
  LayoutGrid,
  Link2,
  List,
  Network,
  PhoneCall,
  Plus,
  PoundSterling,
  Receipt,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import {
  resolveConnectedRecords,
  type RelationalDataset,
  type RelationalEntityType,
} from '../../utils/relationalGraph';
import { formatGbp } from '../../services/jobCostingService';
import {
  computeThreeWayCommercialVariance,
  evaluateContractorComplianceStatus,
} from '../../utils/commercialQuotes';
import { getDocumentExpiryStatus } from '../../services/documentVaultService';
import type { EntityLinkActionPayload } from './ConnectedRecordsPanel';

export interface ConnectionMapFocusTarget {
  type: RelationalEntityType;
  id: string;
  label: string;
}

interface VisualConnectionMapDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialTarget: ConnectionMapFocusTarget | null;
  dataset: RelationalDataset;
  tenantId?: string;
  canLinkRecords?: boolean;
  onOpenEntityDrawer: (type: RelationalEntityType, id: string, label: string) => void;
  onLinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onEscalatePersonalJobToCallout?: (jobId: string) => void;
  onRaisePoFromPersonalJob?: (jobId: string) => void;
}

type MapFilterCategory =
  | 'all'
  | 'assets'
  | 'jobs'
  | 'ppms'
  | 'finance'
  | 'contractors'
  | 'certificates';

const TYPE_DISPLAY: Record<
  RelationalEntityType,
  { badge: string; label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  asset: { badge: 'ASSET', label: 'Asset', icon: Box },
  contractor: { badge: 'CONTRACTOR', label: 'Contractor', icon: Building2 },
  ppm: { badge: 'PPM SCHEDULE', label: 'PPM Schedule', icon: CalendarClock },
  callout: { badge: 'CONTRACTOR CALL-OUT', label: 'Call-Out', icon: PhoneCall },
  reactive: { badge: 'REACTIVE BREAKDOWN', label: 'Breakdown', icon: Wrench },
  personal_job: { badge: 'IN-HOUSE JOB', label: 'In-House Job', icon: ClipboardCheck },
  quote: { badge: 'CONTRACTOR QUOTE', label: 'Quote', icon: FileText },
  po: { badge: 'PURCHASE ORDER', label: 'Purchase Order', icon: Receipt },
  cost_code: { badge: 'COST CODE BUDGET', label: 'Cost Code', icon: PoundSterling },
  document: { badge: 'COMPLIANCE VAULT', label: 'Certificate', icon: FileBadge2 },
};

interface SpokeCardItem {
  key: string;
  side: 'left' | 'right';
  group: string;
  category: Exclude<MapFilterCategory, 'all'>;
  type: RelationalEntityType;
  id: string;
  title: string;
  subtitle: string;
  metaRight?: string;
  statusDot?: 'emerald' | 'amber' | 'rose' | 'neutral';
  statusText?: string;
  progressPct?: number;
  hasRams?: boolean;
}

/**
 * Interactive 10-Module Visual Connection Map Explorer.
 * Pure light-mode minimalist UI (#FFFFFF cards on #F8F9FA dot canvas, 1px #E5E7EB borders,
 * curved SVG Bezier connectors, click any card to smoothly pivot/re-center the map,
 * or click Open Full Drawer to jump directly into any module).
 */
export const VisualConnectionMapDrawer: React.FC<VisualConnectionMapDrawerProps> = ({
  isOpen,
  onClose,
  initialTarget,
  dataset,
  tenantId,
  canLinkRecords = false,
  onOpenEntityDrawer,
  onLinkRecord,
  onEscalatePersonalJobToCallout,
  onRaisePoFromPersonalJob,
}) => {
  const [history, setHistory] = useState<ConnectionMapFocusTarget[]>([]);
  const [viewMode, setViewMode] = useState<'visual' | 'list'>('visual');
  const [filterCat, setFilterCat] = useState<MapFilterCategory>('all');
  const [isLinkerOpen, setIsLinkerOpen] = useState(false);
  const [linkTargetType, setLinkTargetType] = useState<RelationalEntityType>('asset');
  const [linkSearch, setLinkSearch] = useState('');

  useEffect(() => {
    if (!isOpen || !initialTarget) return;
    setHistory([initialTarget]);
    setFilterCat('all');
    setViewMode('visual');
    setIsLinkerOpen(false);
    setLinkSearch('');
  }, [isOpen, initialTarget]);

  const current = history[history.length - 1] || initialTarget;

  const connected = useMemo(() => {
    if (!current) return null;
    return resolveConnectedRecords({
      entityType: current.type,
      entityId: current.id,
      tenantId,
      dataset,
    });
  }, [current, tenantId, dataset]);

  // Build normalized spoke cards split into Left (Origins & Operations) and Right (Delivery, Finance & Compliance)
  const allSpokes: SpokeCardItem[] = useMemo(() => {
    if (!connected) return [];
    const items: SpokeCardItem[] = [];

    // Left: Assets
    for (const a of connected.assets) {
      const splitMeta =
        typeof a.allocatedAmountGbp === 'number' && typeof a.allocatedPercent === 'number'
          ? `${a.allocatedPercent}% · ${formatGbp(a.allocatedAmountGbp)}`
          : a.asset.assetStatus;
      items.push({
        key: `asset-${a.asset.id}`,
        side: 'left',
        group: `Linked Assets (${connected.assets.length})`,
        category: 'assets',
        type: 'asset',
        id: a.asset.id,
        title: `${a.asset.assetCode} · ${a.asset.assetDescription}`,
        subtitle: `${a.asset.building}${a.asset.location ? ` · ${a.asset.location}` : ''}`,
        metaRight: splitMeta,
        statusDot: a.asset.assetStatus === 'Active' ? 'emerald' : 'amber',
      });
    }

    // Left: In-House Jobs
    for (const pj of connected.personalJobs) {
      items.push({
        key: `pj-${pj.job.id}`,
        side: 'left',
        group: `In-House Jobs (${connected.personalJobs.length})`,
        category: 'jobs',
        type: 'personal_job',
        id: pj.job.id,
        title: pj.job.title,
        subtitle: `${pj.job.ownerName} · ${pj.job.priority} priority`,
        statusText: pj.job.stage === 'completed' ? 'Completed' : pj.job.stage,
        statusDot:
          pj.job.stage === 'completed'
            ? 'emerald'
            : pj.job.priority === 'Urgent' || pj.job.priority === 'High'
            ? 'amber'
            : 'neutral',
      });
    }

    // Left: Contractor Call-Outs & Reactive Breakdowns
    const jobCount = connected.callouts.length + connected.reactiveJobs.length;
    for (const c of connected.callouts) {
      const isClosed = /closed|completed|resolved/i.test(c.callout.status);
      items.push({
        key: `callout-${c.callout.id}`,
        side: 'left',
        group: `Call-Outs & Breakdowns (${jobCount})`,
        category: 'jobs',
        type: 'callout',
        id: c.callout.id,
        title: `${c.callout.referenceNumber} · ${c.callout.defectDescription}`,
        subtitle: `${c.callout.building} · ${c.callout.contractorName || 'In-House'}`,
        statusText: c.callout.status,
        statusDot: isClosed ? 'emerald' : 'amber',
      });
    }
    for (const r of connected.reactiveJobs) {
      const isClosed = /closed|completed|resolved/i.test(r.job.status);
      items.push({
        key: `reactive-${r.job.id}`,
        side: 'left',
        group: `Call-Outs & Breakdowns (${jobCount})`,
        category: 'jobs',
        type: 'reactive',
        id: r.job.id,
        title: `${r.job.referenceNumber} · ${r.job.title || r.job.description}`,
        subtitle: `${r.job.site} · ${r.job.priority}`,
        statusText: r.job.status,
        statusDot: isClosed ? 'emerald' : 'amber',
      });
    }

    // Left: PPM Schedules
    for (const p of connected.ppms) {
      items.push({
        key: `ppm-${p.ppm.id}`,
        side: 'left',
        group: `PPM Schedules (${connected.ppms.length})`,
        category: 'ppms',
        type: 'ppm',
        id: p.ppm.id,
        title: p.ppm.regimeName,
        subtitle: `${p.ppm.frequency} · ${p.ppm.sfg20Tier}${p.ppm.nextDueDate ? ` · Due ${p.ppm.nextDueDate}` : ''}`,
        statusDot: p.ppm.active ? 'emerald' : 'neutral',
      });
    }

    // Right: Contractors
    for (const con of connected.contractors) {
      const comp = evaluateContractorComplianceStatus(con.contractor, dataset.documents || []);
      items.push({
        key: `con-${con.contractor.id}`,
        side: 'right',
        group: `Contractors (${connected.contractors.length})`,
        category: 'contractors',
        type: 'contractor',
        id: con.contractor.id,
        title: con.contractor.companyName,
        subtitle: `${con.contractor.tradeCategory} · ${con.contractor.primaryContactName || con.contractor.accountNumber}`,
        statusText: comp.label,
        statusDot:
          comp.status === 'expired'
            ? 'rose'
            : comp.status === 'expiring_soon'
            ? 'amber'
            : 'emerald',
      });
    }

    // Right: Quotes
    for (const q of connected.quotes) {
      items.push({
        key: `quote-${q.quote.id}`,
        side: 'right',
        group: `Quotes (${connected.quotes.length})`,
        category: 'finance',
        type: 'quote',
        id: q.quote.id,
        title: `${q.quote.quoteNumber} v${q.quote.version} · ${q.quote.contractorName}`,
        subtitle: `${q.quote.title}`,
        metaRight: formatGbp(q.quote.grossAmount),
        statusText: q.quote.status.replace(/_/g, ' '),
        statusDot:
          q.quote.status === 'converted_to_po' || q.quote.status === 'approved'
            ? 'emerald'
            : q.quote.status === 'revision_requested'
            ? 'amber'
            : 'neutral',
        hasRams: Boolean(q.quote.ramsFileName),
      });
    }

    // Right: Purchase Orders
    for (const poLink of connected.purchaseOrders) {
      const amountLabel =
        typeof poLink.allocatedAmountGbp === 'number' &&
        typeof poLink.allocatedPercent === 'number' &&
        poLink.allocatedPercent < 100
          ? `${formatGbp(poLink.allocatedAmountGbp)} (${poLink.allocatedPercent}%)`
          : formatGbp(poLink.po.grossAmount);
      items.push({
        key: `po-${poLink.po.id}`,
        side: 'right',
        group: `Purchase Orders (${connected.purchaseOrders.length})`,
        category: 'finance',
        type: 'po',
        id: poLink.po.id,
        title: `${poLink.po.poNumber} · ${poLink.po.title}`,
        subtitle: `${poLink.po.contractorName}${poLink.po.costCodeLabel ? ` · ${poLink.po.costCodeLabel}` : ''}`,
        metaRight: amountLabel,
        statusText: poLink.po.status.replace(/_/g, ' '),
        statusDot:
          poLink.po.status === 'paid' || poLink.po.status === 'approved'
            ? 'emerald'
            : poLink.po.status === 'pending_approval'
            ? 'amber'
            : 'neutral',
      });
    }

    // Right: Cost Code Budgets
    for (const cc of connected.costCodes) {
      items.push({
        key: `cc-${cc.costCode.id}`,
        side: 'right',
        group: `Cost Code Budgets (${connected.costCodes.length})`,
        category: 'finance',
        type: 'cost_code',
        id: cc.costCode.id,
        title: `${cc.costCode.code} · ${cc.costCode.name}`,
        subtitle: `${formatGbp(cc.committedGbp)} / ${formatGbp(cc.costCode.annualBudget)} (${cc.utilizationPct}% used)`,
        progressPct: Math.min(100, cc.utilizationPct),
        statusDot: cc.utilizationPct >= 95 ? 'rose' : cc.utilizationPct >= 80 ? 'amber' : 'emerald',
      });
    }

    // Right: Compliance Vault Documents
    for (const d of connected.documents) {
      const expStatus = getDocumentExpiryStatus(d.document.expiryDate);
      const expLabel =
        expStatus === 'expired'
          ? 'Expired'
          : expStatus === 'expiring_30d'
          ? 'Expiring ≤ 30d'
          : expStatus === 'expiring_60d'
          ? 'Expiring ≤ 60d'
          : expStatus === 'valid'
          ? 'Valid'
          : 'On file';
      items.push({
        key: `doc-${d.document.id}`,
        side: 'right',
        group: `Compliance Vault (${connected.documents.length})`,
        category: 'certificates',
        type: 'document',
        id: d.document.id,
        title: d.document.title || d.document.fileName,
        subtitle: `${d.document.category.replace(/_/g, ' ')}${d.document.verifiedAt ? ' · Verified' : ''}`,
        statusText: expLabel,
        statusDot:
          expStatus === 'expired'
            ? 'rose'
            : expStatus === 'expiring_30d' || expStatus === 'expiring_60d'
            ? 'amber'
            : 'emerald',
      });
    }

    return items;
  }, [connected, dataset.documents]);

  const filteredSpokes = useMemo(
    () => (filterCat === 'all' ? allSpokes : allSpokes.filter((s) => s.category === filterCat)),
    [allSpokes, filterCat]
  );

  const leftSpokes = useMemo(
    () => filteredSpokes.filter((s) => s.side === 'left'),
    [filteredSpokes]
  );
  const rightSpokes = useMemo(
    () => filteredSpokes.filter((s) => s.side === 'right'),
    [filteredSpokes]
  );

  // Group left/right spokes cleanly while preserving order
  const groupSpokes = (list: SpokeCardItem[]) => {
    const map = new Map<string, SpokeCardItem[]>();
    for (const item of list) {
      const arr = map.get(item.group) || [];
      arr.push(item);
      map.set(item.group, arr);
    }
    return Array.from(map.entries());
  };

  const leftGroups = useMemo(() => groupSpokes(leftSpokes), [leftSpokes]);
  const rightGroups = useMemo(() => groupSpokes(rightSpokes), [rightSpokes]);

  // Center entity rich metadata
  const centerDetails = useMemo(() => {
    if (!current || !connected) return null;
    if (current.type === 'po') {
      const po = dataset.purchaseOrders.find((p) => p.id === current.id);
      if (!po) return null;
      const variance = computeThreeWayCommercialVariance({
        quotedGross: po.quotedAmount,
        poGross: po.grossAmount,
        invoicedGross: po.invoicedGrossAmount,
      });
      return {
        headline: `${formatGbp(po.grossAmount)} Inc VAT · ${po.status.replace(/_/g, ' ')}`,
        badgeText:
          variance.severity !== 'ok' ? `3-Way Match: ${variance.summaryLabel}` : variance.summaryLabel,
        badgeTone: variance.severity,
        rows: [
          { k: 'Vendor', v: po.contractorName },
          { k: 'Cost Code', v: po.costCodeLabel || 'Unallocated' },
          { k: 'Requested By', v: po.requestedBy },
        ],
      };
    }
    if (current.type === 'asset') {
      const asset = dataset.assets.find((a) => a.id === current.id);
      if (!asset) return null;
      return {
        headline: `${asset.building}${asset.location ? ` · ${asset.location}` : ''}`,
        badgeText: `${asset.assetStatus} · ${asset.sfg20Tier || 'PPM'}`,
        badgeTone: asset.assetStatus === 'Active' ? ('ok' as const) : ('warning' as const),
        rows: [
          { k: 'Allocated Spend', v: formatGbp(connected.costSummary.totalGrossGbp) },
          { k: 'Next PPM Due', v: asset.nextDueDate || 'Scheduled' },
          { k: 'Assigned To', v: asset.assignedTo || 'Estates Team' },
        ],
      };
    }
    if (current.type === 'cost_code') {
      const cc = (dataset.costCodes || []).find((c) => c.id === current.id);
      if (!cc) return null;
      const usedPct =
        cc.annualBudget > 0
          ? Math.round((connected.costSummary.totalGrossGbp / cc.annualBudget) * 1000) / 10
          : 0;
      return {
        headline: `Budget ${formatGbp(cc.annualBudget)} · ${usedPct}% utilised`,
        badgeText: `${connected.purchaseOrders.length} Linked POs`,
        badgeTone: usedPct >= 95 ? ('critical' as const) : usedPct >= 80 ? ('warning' as const) : ('ok' as const),
        rows: [
          { k: 'Committed POs', v: formatGbp(connected.costSummary.totalGrossGbp) },
          { k: 'Invoiced', v: formatGbp(connected.costSummary.totalInvoicedGbp) },
          { k: 'Remaining', v: formatGbp(Math.max(0, cc.annualBudget - connected.costSummary.totalGrossGbp)) },
        ],
      };
    }
    if (current.type === 'personal_job') {
      const pj = (dataset.personalJobs || []).find((j) => j.id === current.id);
      if (!pj) return null;
      return {
        headline: `Stage: ${pj.stage.toUpperCase()} · ${pj.priority} Priority`,
        badgeText: `Owner: ${pj.ownerName}`,
        badgeTone: pj.priority === 'Urgent' ? ('critical' as const) : ('ok' as const),
        rows: [
          { k: 'Building', v: pj.linkedBuilding || 'Estate-wide' },
          { k: 'Linked Asset', v: pj.linkedAssetCode || 'None' },
          { k: 'Due Date', v: pj.dueDate || 'Flexible' },
        ],
      };
    }
    return {
      headline: connected.sublabel || TYPE_DISPLAY[current.type].label,
      badgeText: `${connected.counts.total} Connected Records`,
      badgeTone: 'ok' as const,
      rows: [
        { k: 'Linked Assets', v: String(connected.counts.assets) },
        { k: 'Linked POs', v: String(connected.counts.purchaseOrders) },
        { k: 'Total Value', v: formatGbp(connected.costSummary.totalGrossGbp) },
      ],
    };
  }, [current, connected, dataset]);

  // Quick-linker candidates
  const linkCandidates = useMemo(() => {
    if (!isLinkerOpen || !current || !connected) return [];
    const q = linkSearch.trim().toLowerCase();
    if (linkTargetType === 'asset') {
      const existing = new Set(connected.assets.map((a) => a.asset.id));
      return dataset.assets
        .filter((a) => !a.isVirtualParent && !existing.has(a.id) && a.id !== current.id)
        .filter((a) => !q || `${a.assetCode} ${a.assetDescription} ${a.building}`.toLowerCase().includes(q))
        .slice(0, 15)
        .map((a) => ({ id: a.id, label: `${a.assetCode} · ${a.assetDescription}`, meta: a.building }));
    }
    if (linkTargetType === 'contractor') {
      const existing = new Set(connected.contractors.map((c) => c.contractor.id));
      return dataset.contractors
        .filter((c) => !existing.has(c.id) && c.id !== current.id)
        .filter((c) => !q || `${c.companyName} ${c.tradeCategory}`.toLowerCase().includes(q))
        .slice(0, 15)
        .map((c) => ({ id: c.id, label: c.companyName, meta: c.tradeCategory }));
    }
    if (linkTargetType === 'callout') {
      const existing = new Set(connected.callouts.map((c) => c.callout.id));
      return dataset.callouts
        .filter((c) => !existing.has(c.id) && c.id !== current.id)
        .filter((c) => !q || `${c.referenceNumber} ${c.defectDescription}`.toLowerCase().includes(q))
        .slice(0, 15)
        .map((c) => ({ id: c.id, label: `${c.referenceNumber} · ${c.defectDescription.slice(0, 44)}`, meta: c.status }));
    }
    if (linkTargetType === 'po') {
      const existing = new Set(connected.purchaseOrders.map((p) => p.po.id));
      return dataset.purchaseOrders
        .filter((p) => !existing.has(p.id) && p.id !== current.id)
        .filter((p) => !q || `${p.poNumber} ${p.title}`.toLowerCase().includes(q))
        .slice(0, 15)
        .map((p) => ({ id: p.id, label: `${p.poNumber} · ${p.title.slice(0, 42)}`, meta: formatGbp(p.grossAmount) }));
    }
    return [];
  }, [isLinkerOpen, current, connected, linkTargetType, linkSearch, dataset]);

  if (!isOpen || !current || !connected) return null;

  const FocusIcon = TYPE_DISPLAY[current.type].icon;

  const pivotTo = (target: ConnectionMapFocusTarget) => {
    setFilterCat('all');
    setIsLinkerOpen(false);
    setHistory((prev) => {
      const existingIdx = prev.findIndex((p) => p.type === target.type && p.id === target.id);
      if (existingIdx >= 0) return prev.slice(0, existingIdx + 1);
      return [...prev, target];
    });
  };

  const handleBack = () => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const countByCat = {
    all: allSpokes.length,
    assets: allSpokes.filter((s) => s.category === 'assets').length,
    jobs: allSpokes.filter((s) => s.category === 'jobs').length,
    ppms: allSpokes.filter((s) => s.category === 'ppms').length,
    finance: allSpokes.filter((s) => s.category === 'finance').length,
    contractors: allSpokes.filter((s) => s.category === 'contractors').length,
    certificates: allSpokes.filter((s) => s.category === 'certificates').length,
  };

  const dotStyle = (tone?: SpokeCardItem['statusDot']) => {
    if (tone === 'rose') return 'bg-rose-600';
    if (tone === 'amber') return 'bg-amber-500';
    if (tone === 'emerald') return 'bg-emerald-600';
    return 'bg-[#9CA3AF]';
  };

  const renderSpokeCard = (item: SpokeCardItem) => {
    const Icon = TYPE_DISPLAY[item.type].icon;
    return (
      <div
        key={item.key}
        role="button"
        tabIndex={0}
        onClick={() => pivotTo({ type: item.type, id: item.id, label: item.title })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            pivotTo({ type: item.type, id: item.id, label: item.title });
          }
        }}
        className="group rounded-xl bg-white border border-[#E5E7EB] hover:border-[#111827] hover:shadow-sm px-3.5 py-3 transition-all cursor-pointer text-left space-y-1.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center shrink-0 mt-0.5">
              <Icon className="w-3.5 h-3.5 text-[#111827]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#111827] leading-snug line-clamp-1">
                {item.title}
              </div>
              <div className="text-[11px] text-[#6B7280] line-clamp-1 mt-0.5">
                {item.subtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
                onOpenEntityDrawer(item.type, item.id, item.title);
              }}
              className="p-1 rounded-md text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
              title={`Open full ${TYPE_DISPLAY[item.type].label} drawer`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#111827] transition-colors" />
          </div>
        </div>

        {(item.metaRight || item.statusText || item.hasRams || typeof item.progressPct === 'number') && (
          <div className="pl-9 space-y-1.5">
            {typeof item.progressPct === 'number' && (
              <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    item.statusDot === 'rose'
                      ? 'bg-rose-600'
                      : item.statusDot === 'amber'
                      ? 'bg-amber-500'
                      : 'bg-[#111827]'
                  }`}
                  style={{ width: `${Math.min(100, item.progressPct)}%` }}
                />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                {item.statusText && (
                  <span className="inline-flex items-center gap-1.5 text-[#6B7280] font-medium capitalize">
                    <span className={`w-1.5 h-1.5 rounded-full ${dotStyle(item.statusDot)}`} />
                    <span className="truncate">{item.statusText}</span>
                  </span>
                )}
                {item.hasRams && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[10px] font-semibold text-[#111827]">
                    <FileCheck2 className="w-2.5 h-2.5" />
                    RAMS PDF
                  </span>
                )}
              </div>
              {item.metaRight && (
                <span className="font-mono font-bold text-[#111827] shrink-0">
                  {item.metaRight}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Compute dynamic SVG curved Bezier paths connecting left/right cards to the center focal card
  const leftCurves = Math.min(leftSpokes.length, 8);
  const rightCurves = Math.min(rightSpokes.length, 8);

  return (
    <div
      id="visual-connection-map-overlay"
      className="fixed inset-0 z-[78] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Visual Connection Map — ${connected.label}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1360px] h-[92vh] rounded-2xl bg-[#F8F9FA] border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Breadcrumb & Controls Bar */}
        <div className="bg-white border-b border-[#E5E7EB] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            {history.length > 1 && (
              <button
                type="button"
                id="connection-map-back-btn"
                onClick={handleBack}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            <div className="flex items-center gap-1.5 text-xs overflow-x-auto max-w-[650px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#111827] shrink-0">
                <Network className="w-4 h-4 text-[#111827]" />
                Visual Connection Map
              </span>
              {history.map((item, idx) => {
                const isLast = idx === history.length - 1;
                return (
                  <React.Fragment key={`${item.type}-${item.id}-${idx}`}>
                    <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => setHistory((prev) => prev.slice(0, idx + 1))}
                      className={`truncate max-w-[190px] text-xs ${
                        isLast
                          ? 'font-bold text-[#111827] cursor-default'
                          : 'text-[#6B7280] hover:text-[#111827] cursor-pointer'
                      }`}
                    >
                      {item.label}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Visual Map / List View Toggle */}
            <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('visual')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'visual'
                    ? 'bg-[#111827] text-white'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Visual Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#111827] text-white'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List View
              </button>
            </div>

            {canLinkRecords && onLinkRecord && (
              <button
                type="button"
                id="connection-map-link-record-btn"
                onClick={() => setIsLinkerOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Link Record
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
              aria-label="Close Visual Connection Map"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Module Filter Pill Strip */}
        <div className="bg-white border-b border-[#E5E7EB] px-5 py-2.5 flex items-center justify-between gap-3 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 flex-nowrap">
            {(
              [
                { id: 'all', label: `All Links`, count: countByCat.all },
                { id: 'assets', label: 'Assets', count: countByCat.assets },
                { id: 'jobs', label: 'In-House & Call-Outs', count: countByCat.jobs },
                { id: 'ppms', label: 'PPMs', count: countByCat.ppms },
                { id: 'finance', label: 'Quotes, POs & Costs', count: countByCat.finance },
                { id: 'contractors', label: 'Contractors', count: countByCat.contractors },
                { id: 'certificates', label: 'Certificates', count: countByCat.certificates },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterCat(pill.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  filterCat === pill.id
                    ? 'bg-[#111827] text-white border-[#111827]'
                    : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                    filterCat === pill.id
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F3F4F6] text-[#6B7280]'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#6B7280] whitespace-nowrap hidden xl:inline">
            Click any card to pivot the map · Click ↗ to open its full drawer
          </span>
        </div>

        {/* Optional Inline Link Record Bar */}
        {isLinkerOpen && canLinkRecords && onLinkRecord && (
          <div className="bg-white border-b border-[#E5E7EB] px-5 py-3 flex flex-wrap items-center gap-3 shrink-0">
            <span className="text-xs font-bold text-[#111827] inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Connect to {connected.label}:
            </span>
            <select
              value={linkTargetType}
              onChange={(e) => setLinkTargetType(e.target.value as RelationalEntityType)}
              className="px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-[#F8F9FA]"
            >
              <option value="asset">Asset</option>
              <option value="contractor">Contractor</option>
              <option value="callout">Contractor Call-Out</option>
              <option value="po">Purchase Order</option>
            </select>
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="Search record to link..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {linkCandidates.slice(0, 4).map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    void onLinkRecord({
                      sourceType: current.type,
                      sourceId: current.id,
                      targetType: linkTargetType,
                      targetId: cand.id,
                    });
                    setLinkSearch('');
                    setIsLinkerOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F3F4F6] hover:bg-[#111827] hover:text-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111827] transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span className="truncate max-w-[160px]">{cand.label}</span>
                </button>
              ))}
              {linkCandidates.length === 0 && (
                <span className="text-xs text-[#6B7280]">No unlinked matches</span>
              )}
            </div>
          </div>
        )}

        {/* Main Interactive Canvas */}
        <div
          className="flex-1 overflow-y-auto p-5 sm:p-7"
          style={{
            backgroundImage: 'radial-gradient(#D1D5DB 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          {viewMode === 'visual' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center min-h-full">
              {/* LEFT SPOKES: Origins, Assets, In-House Jobs, Call-Outs, PPMs */}
              <div className="lg:col-span-4 space-y-4">
                {leftGroups.length === 0 ? (
                  <div className="rounded-xl bg-white/90 border border-dashed border-[#E5E7EB] p-5 text-center text-xs text-[#6B7280]">
                    No linked Assets, Jobs, Call-Outs, or PPMs in this filter.
                  </div>
                ) : (
                  leftGroups.map(([groupName, items]) => (
                    <div key={groupName} className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-1">
                        {groupName}
                      </div>
                      <div className="space-y-2">{items.map(renderSpokeCard)}</div>
                    </div>
                  ))
                )}
              </div>

              {/* CENTER HUB WITH CURVED SVG CONNECTORS */}
              <div className="lg:col-span-4 flex items-center justify-center relative py-4">
                {/* Left Bezier Connectors (Desktop) */}
                {leftCurves > 0 && (
                  <svg
                    aria-hidden="true"
                    className="hidden lg:block absolute -left-8 top-1/2 -translate-y-1/2 w-10 h-64 pointer-events-none"
                    viewBox="0 0 40 256"
                    fill="none"
                  >
                    {Array.from({ length: leftCurves }).map((_, idx) => {
                      const y =
                        leftCurves === 1
                          ? 128
                          : 24 + (idx * 208) / Math.max(1, leftCurves - 1);
                      return (
                        <path
                          key={`l-${idx}`}
                          d={`M 0 ${y} C 22 ${y}, 18 128, 40 128`}
                          stroke="#CBD5E1"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </svg>
                )}

                {/* Right Bezier Connectors (Desktop) */}
                {rightCurves > 0 && (
                  <svg
                    aria-hidden="true"
                    className="hidden lg:block absolute -right-8 top-1/2 -translate-y-1/2 w-10 h-64 pointer-events-none"
                    viewBox="0 0 40 256"
                    fill="none"
                  >
                    {Array.from({ length: rightCurves }).map((_, idx) => {
                      const y =
                        rightCurves === 1
                          ? 128
                          : 24 + (idx * 208) / Math.max(1, rightCurves - 1);
                      return (
                        <path
                          key={`r-${idx}`}
                          d={`M 0 128 C 22 128, 18 ${y}, 40 ${y}`}
                          stroke="#CBD5E1"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </svg>
                )}

                {/* Focal Entity Card */}
                <div
                  id="connection-map-center-card"
                  className="w-full max-w-sm rounded-2xl bg-white border-2 border-[#111827] shadow-lg overflow-hidden"
                >
                  <div className="px-5 pt-4 pb-3 border-b border-[#E5E7EB] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                        <FocusIcon className="w-3 h-3" />
                        {TYPE_DISPLAY[current.type].badge}
                      </span>
                      <span className="text-[11px] font-mono text-[#6B7280]">
                        {connected.counts.total} links
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-[#111827] leading-tight">
                      {connected.label}
                    </h3>
                    {centerDetails && (
                      <p className="text-xs font-medium text-[#6B7280]">{centerDetails.headline}</p>
                    )}

                    {centerDetails?.badgeText && (
                      <div
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${
                          centerDetails.badgeTone === 'critical'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : centerDetails.badgeTone === 'warning'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-[#F8F9FA] text-[#111827] border-[#E5E7EB]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            centerDetails.badgeTone === 'critical'
                              ? 'bg-rose-600'
                              : centerDetails.badgeTone === 'warning'
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                          }`}
                        />
                        {centerDetails.badgeText}
                      </div>
                    )}
                  </div>

                  {centerDetails && (
                    <div className="px-5 py-3 bg-[#F8F9FA]/70 border-b border-[#E5E7EB] space-y-1.5 text-xs">
                      {centerDetails.rows.map((row) => (
                        <div key={row.k} className="flex items-center justify-between gap-2">
                          <span className="text-[#6B7280]">{row.k}</span>
                          <span className="font-semibold text-[#111827] truncate max-w-[200px]">
                            {row.v}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="p-4 space-y-2 bg-white">
                    <button
                      type="button"
                      id="connection-map-open-full-drawer-btn"
                      onClick={() => {
                        onClose();
                        onOpenEntityDrawer(current.type, current.id, connected.label);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      <span>Open Full {TYPE_DISPLAY[current.type].label} Drawer</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    {/* 1-Click Escalation Actions directly when viewing an In-House Job */}
                    {current.type === 'personal_job' &&
                      (onEscalatePersonalJobToCallout || onRaisePoFromPersonalJob) && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          {onEscalatePersonalJobToCallout && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onEscalatePersonalJobToCallout(current.id);
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[11px] font-semibold text-[#111827] cursor-pointer"
                            >
                              <PhoneCall className="w-3 h-3 text-[#6B7280]" />
                              Escalate Call-Out
                            </button>
                          )}
                          {onRaisePoFromPersonalJob && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onRaisePoFromPersonalJob(current.id);
                              }}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[11px] font-semibold text-[#111827] cursor-pointer"
                            >
                              <Receipt className="w-3 h-3 text-[#6B7280]" />
                              Raise PO
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* RIGHT SPOKES: Contractors, Quotes, POs, Cost Codes, Compliance Certificates */}
              <div className="lg:col-span-4 space-y-4">
                {rightGroups.length === 0 ? (
                  <div className="rounded-xl bg-white/90 border border-dashed border-[#E5E7EB] p-5 text-center text-xs text-[#6B7280]">
                    No linked Contractors, Quotes, POs, Cost Codes, or Certificates in this filter.
                  </div>
                ) : (
                  rightGroups.map(([groupName, items]) => (
                    <div key={groupName} className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] px-1">
                        {groupName}
                      </div>
                      <div className="space-y-2">{items.map(renderSpokeCard)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            /* Compact List View */
            <div className="max-w-4xl mx-auto rounded-xl bg-white border border-[#E5E7EB] overflow-hidden">
              <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between">
                <span className="text-xs font-bold text-[#111827]">
                  All Connected Records for {connected.label} ({filteredSpokes.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEntityDrawer(current.type, current.id, connected.label);
                  }}
                  className="text-xs font-semibold text-[#111827] hover:underline cursor-pointer"
                >
                  Open {TYPE_DISPLAY[current.type].label} Drawer →
                </button>
              </div>
              {filteredSpokes.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6B7280]">
                  No connected records match the selected module filter.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {filteredSpokes.map((item) => {
                    const Icon = TYPE_DISPLAY[item.type].icon;
                    return (
                      <div
                        key={item.key}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8F9FA]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-[#111827]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#111827] truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#6B7280] truncate">
                              {TYPE_DISPLAY[item.type].label} · {item.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.metaRight && (
                            <span className="text-xs font-mono font-bold text-[#111827]">
                              {item.metaRight}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => pivotTo({ type: item.type, id: item.id, label: item.title })}
                            className="px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[11px] font-semibold text-[#111827] cursor-pointer"
                          >
                            Focus Map
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenEntityDrawer(item.type, item.id, item.title);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Open
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
