import React, { useMemo, useState } from 'react';
import {
  Box,
  Building2,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  FileBadge2,
  FileText,
  Link2,
  Network,
  PhoneCall,
  Plus,
  PoundSterling,
  Receipt,
  Search,
  Unlink,
  Wrench,
  X,
} from 'lucide-react';
import { formatGbp } from '../../services/jobCostingService';
import { formatContractDateUk } from '../../utils/contractorContracts';
import { useConnectedRecords } from '../../hooks/useConnectedRecords';
import type {
  RelationalDataset,
  RelationalEntityType,
} from '../../utils/relationalGraph';
import { EntityChip } from './EntityChip';

export interface EntityLinkActionPayload {
  sourceType: RelationalEntityType;
  sourceId: string;
  targetType: RelationalEntityType;
  targetId: string;
}

interface ConnectedRecordsPanelProps {
  entityType: RelationalEntityType;
  entityId: string;
  dataset: RelationalDataset;
  tenantId?: string;
  isLoading?: boolean;
  canLinkRecords?: boolean;
  onNavigate?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenConnectionMap?: (type: RelationalEntityType, id: string, label: string) => void;
  onLinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onUnlinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  /** Optional external trigger to pre-open the link picker for a specific target type */
  initialLinkTargetType?: RelationalEntityType | null;
  onClearInitialLinkTarget?: () => void;
}

const TARGET_LABELS: Record<RelationalEntityType, string> = {
  asset: 'Asset',
  contractor: 'Contractor',
  ppm: 'PPM Schedule',
  callout: 'Call-Out',
  reactive: 'Reactive Job',
  personal_job: 'In-House Job',
  quote: 'Quote',
  po: 'Purchase Order',
  cost_code: 'Cost Code',
  document: 'Certificate',
};

function getLinkableTargetTypes(sourceType: RelationalEntityType): RelationalEntityType[] {
  switch (sourceType) {
    case 'asset':
      return ['contractor', 'callout', 'po'];
    case 'contractor':
      return ['asset', 'ppm', 'callout', 'po'];
    case 'ppm':
      return ['contractor', 'callout', 'po'];
    case 'callout':
      return ['asset', 'contractor', 'ppm', 'po'];
    case 'reactive':
      return ['asset', 'contractor', 'ppm', 'po'];
    case 'personal_job':
      return ['asset', 'callout', 'po', 'contractor'];
    case 'quote':
      return ['asset', 'contractor', 'callout', 'po'];
    case 'po':
      return ['contractor', 'asset', 'callout', 'reactive', 'ppm'];
    case 'cost_code':
      return ['po'];
    case 'document':
      return ['asset', 'contractor', 'po'];
  }
}

export const ConnectedRecordsPanel: React.FC<ConnectedRecordsPanelProps> = ({
  entityType,
  entityId,
  dataset,
  tenantId,
  isLoading = false,
  canLinkRecords = false,
  onNavigate,
  onOpenConnectionMap,
  onLinkRecord,
  onUnlinkRecord,
  initialLinkTargetType = null,
  onClearInitialLinkTarget,
}) => {
  const connected = useConnectedRecords(entityType, entityId, dataset, {
    tenantId,
    isLoading,
  });

  const [isLinkerOpen, setIsLinkerOpen] = useState(false);
  const [linkTargetType, setLinkTargetType] = useState<RelationalEntityType>(
    initialLinkTargetType || getLinkableTargetTypes(entityType)[0]
  );
  const [linkSearch, setLinkSearch] = useState('');

  React.useEffect(() => {
    if (initialLinkTargetType) {
      setLinkTargetType(initialLinkTargetType);
      setIsLinkerOpen(true);
      onClearInitialLinkTarget?.();
    }
  }, [initialLinkTargetType, onClearInitialLinkTarget]);

  const linkableTypes = useMemo(() => getLinkableTargetTypes(entityType), [entityType]);

  const candidateOptions = useMemo(() => {
    if (!isLinkerOpen) return [];
    const q = linkSearch.trim().toLowerCase();

    if (linkTargetType === 'asset') {
      const existingIds = new Set(connected.assets.map((x) => x.asset.id));
      return dataset.assets
        .filter((a) => !a.isVirtualParent && !existingIds.has(a.id))
        .filter((a) =>
          !q ||
          `${a.assetCode} ${a.assetDescription} ${a.building}`.toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map((a) => ({
          id: a.id,
          label: `${a.assetCode} · ${a.assetDescription}`,
          meta: a.building,
        }));
    }

    if (linkTargetType === 'contractor') {
      const existingIds = new Set(connected.contractors.map((x) => x.contractor.id));
      return dataset.contractors
        .filter((c) => !existingIds.has(c.id))
        .filter((c) =>
          !q || `${c.companyName} ${c.tradeCategory} ${c.accountNumber}`.toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map((c) => ({
          id: c.id,
          label: c.companyName,
          meta: c.tradeCategory,
        }));
    }

    if (linkTargetType === 'ppm') {
      const existingIds = new Set(connected.ppms.map((x) => x.ppm.id));
      return dataset.ppmRegimes
        .filter((r) => !existingIds.has(r.id))
        .filter((r) =>
          !q || `${r.regimeName} ${r.frequency} ${r.assignedTo}`.toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map((r) => ({
          id: r.id,
          label: r.regimeName,
          meta: `${r.frequency} · Due ${r.nextDueDate || 'TBC'}`,
        }));
    }

    if (linkTargetType === 'callout') {
      const existingIds = new Set(connected.callouts.map((x) => x.callout.id));
      return dataset.callouts
        .filter((c) => !existingIds.has(c.id))
        .filter((c) =>
          !q ||
          `${c.referenceNumber} ${c.defectDescription} ${c.assetCode} ${c.contractorName}`
            .toLowerCase()
            .includes(q)
        )
        .slice(0, 25)
        .map((c) => ({
          id: c.id,
          label: `${c.referenceNumber} · ${c.defectDescription.slice(0, 52)}`,
          meta: `${c.building} · ${c.status}`,
        }));
    }

    if (linkTargetType === 'reactive') {
      const existingIds = new Set(connected.reactiveJobs.map((x) => x.job.id));
      return dataset.reactiveJobs
        .filter((j) => !existingIds.has(j.id))
        .filter((j) =>
          !q || `${j.referenceNumber} ${j.description} ${j.site}`.toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map((j) => ({
          id: j.id,
          label: `${j.referenceNumber} · ${j.description.slice(0, 52)}`,
          meta: `${j.site} · ${j.status}`,
        }));
    }

    if (linkTargetType === 'po') {
      const existingIds = new Set(connected.purchaseOrders.map((x) => x.po.id));
      return dataset.purchaseOrders
        .filter((p) => !existingIds.has(p.id) && p.id !== entityId)
        .filter((p) =>
          !q ||
          `${p.poNumber} ${p.title} ${p.contractorName}`.toLowerCase().includes(q)
        )
        .slice(0, 25)
        .map((p) => ({
          id: p.id,
          label: `${p.poNumber} · ${p.title}`,
          meta: `${formatGbp(p.grossAmount)} · ${p.contractorName}`,
        }));
    }

    return [];
  }, [isLinkerOpen, linkTargetType, linkSearch, dataset, connected, entityId]);

  if (connected.isLoading) {
    return (
      <section
        id="connected-records-panel"
        className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700/80 p-4 space-y-3 animate-pulse"
      >
        <div className="h-4 w-44 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="grid grid-cols-3 gap-2">
          <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg" />
          <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg" />
          <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg" />
        </div>
        <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg" />
      </section>
    );
  }

  const showContractors = entityType !== 'contractor';
  const showAssets = entityType !== 'asset';
  const showPpms = entityType !== 'ppm';
  const showWorkOrders = true;
  const showPos = entityType !== 'po';

  const hasAnyLinked = connected.counts.total > 0;

  return (
    <section
      id="connected-records-panel"
      aria-labelledby="connected-records-heading"
      className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700/80 overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#F8F9FA] dark:bg-slate-800/50 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[#111827] dark:text-slate-200" />
          <h3
            id="connected-records-heading"
            className="text-sm font-semibold text-[#111827] dark:text-slate-100"
          >
            Connected Records
          </h3>
          <span
            id="connected-records-total-badge"
            className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] dark:text-slate-300"
          >
            {connected.counts.total} linked
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onOpenConnectionMap && (
            <button
              id="connected-records-open-visual-map-btn"
              type="button"
              onClick={() => onOpenConnectionMap(entityType, entityId, connected.label || entityId)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#111827] hover:bg-slate-800 text-white transition-colors cursor-pointer"
              title="Open interactive Visual Connection Map for this record"
            >
              <Network className="w-3.5 h-3.5" />
              <span>Visual Map</span>
            </button>
          )}
          {canLinkRecords && onLinkRecord && (
            <button
              id="connected-records-link-toggle-btn"
              type="button"
              onClick={() => {
                setIsLinkerOpen((v) => !v);
                setLinkSearch('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 border border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isLinkerOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isLinkerOpen ? 'Close Picker' : 'Link Record'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Link Record Picker */}
      {isLinkerOpen && canLinkRecords && onLinkRecord && (
        <div
          id="connected-records-linker-box"
          className="px-4 py-3 bg-[#F8F9FA] dark:bg-slate-800/35 border-b border-[#E5E7EB] dark:border-slate-800 space-y-2.5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {linkableTypes.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setLinkTargetType(t);
                  setLinkSearch('');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  linkTargetType === t
                    ? 'bg-[#111827] dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-[#6B7280] dark:text-slate-300 border border-[#E5E7EB] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {TARGET_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              id="connected-records-link-search"
              type="text"
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
              placeholder={`Search ${TARGET_LABELS[linkTargetType].toLowerCase()} to link...`}
              className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-xs text-[#111827] dark:text-slate-100 placeholder:text-[#6B7280] outline-none focus:border-slate-400"
            />
          </div>

          {candidateOptions.length === 0 ? (
            <p className="text-xs text-[#6B7280] dark:text-slate-400 py-1">
              No unlinked {TARGET_LABELS[linkTargetType].toLowerCase()} records match your search.
            </p>
          ) : (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {candidateOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onLinkRecord({
                      sourceType: entityType,
                      sourceId: entityId,
                      targetType: linkTargetType,
                      targetId: opt.id,
                    });
                    setIsLinkerOpen(false);
                    setLinkSearch('');
                  }}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-[#F8F9FA] dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-medium text-[#111827] dark:text-slate-100 truncate">
                    {opt.label}
                  </span>
                  <span className="text-[11px] text-[#6B7280] dark:text-slate-400 shrink-0">
                    {opt.meta}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Special Context Strips: Contractor Contract Status Bar / Cost Allocation Summary */}
      {entityType === 'contractor' && connected.primaryContract && (
        <div className="px-4 py-2.5 border-b border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#6B7280] dark:text-slate-400">
            <span className="font-medium text-[#111827] dark:text-slate-200">
              Contract Status:
            </span>
            <span className="font-mono text-[11px]">
              {formatContractDateUk(connected.primaryContract.contract.startDate)} →{' '}
              {connected.primaryContract.hasEndDate
                ? formatContractDateUk(connected.primaryContract.contract.endDate)
                : 'No end date set'}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
              connected.primaryContract.computedStatus === 'Expired'
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                : connected.primaryContract.computedStatus === 'Expiring Soon'
                ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
            }`}
          >
            {connected.primaryContract.computedStatus}
          </span>
        </div>
      )}

      {(entityType === 'asset' || entityType === 'po' || connected.costSummary.totalGrossGbp > 0) && (
        <div className="px-4 py-2.5 border-b border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400">
            <PoundSterling className="w-3.5 h-3.5" />
            <span>
              {entityType === 'po' ? 'Cost Allocation Summary' : 'Aggregate Linked PO Spend'}
            </span>
            {connected.costSummary.costCodeLabel && (
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200">
                {connected.costSummary.costCodeLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
              Net {formatGbp(connected.costSummary.totalNetGbp)}
            </span>
            <span className="text-xs font-bold text-[#111827] dark:text-slate-100">
              Gross {formatGbp(connected.costSummary.totalGrossGbp)}
            </span>
          </div>
        </div>
      )}

      {/* Body Groups */}
      {!hasAnyLinked ? (
        <div
          id="connected-records-empty"
          className="px-4 py-6 text-center text-xs text-[#6B7280] dark:text-slate-400 space-y-1"
        >
          <p className="font-semibold text-[#111827] dark:text-slate-200">
            0 linked records yet
          </p>
          <p>
            No related assets, contractors, PPM schedules, work orders, or purchase orders are
            associated with this record yet.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
          {/* Contractors Group */}
          {showContractors && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Contractors</span>
                </span>
                <span className="font-mono">{connected.counts.contractors}</span>
              </div>
              {connected.contractors.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-500">0 linked</p>
              ) : (
                <div className="space-y-1.5">
                  {connected.contractors.map(({ contractor, relationship, canUnlink }) => (
                    <div
                      key={contractor.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EntityChip
                          type="contractor"
                          id={contractor.id}
                          label={contractor.companyName}
                          sublabel={contractor.tradeCategory}
                          onClick={
                            onNavigate
                              ? () => onNavigate('contractor', contractor.id, contractor.companyName)
                              : undefined
                          }
                        />
                        <span className="text-[11px] text-[#6B7280] dark:text-slate-400 capitalize shrink-0">
                          {relationship.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canLinkRecords && canUnlink && onUnlinkRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onUnlinkRecord({
                                sourceType: entityType,
                                sourceId: entityId,
                                targetType: 'contractor',
                                targetId: contractor.id,
                              })
                            }
                            className="p-1 text-[#6B7280] hover:text-rose-700 dark:hover:text-rose-400 rounded cursor-pointer"
                            title={`Unlink ${contractor.companyName}`}
                            aria-label={`Unlink ${contractor.companyName}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('contractor', contractor.id, contractor.companyName)
                            }
                            className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-slate-100 rounded cursor-pointer"
                            aria-label={`Open ${contractor.companyName}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Assets Group */}
          {showAssets && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5" />
                  <span>Assets</span>
                </span>
                <span className="font-mono">{connected.counts.assets}</span>
              </div>
              {connected.assets.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-500">0 linked</p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {connected.assets.map(({ asset, relationship, canUnlink }) => (
                    <div
                      key={asset.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EntityChip
                          type="asset"
                          id={asset.id}
                          label={asset.assetCode}
                          sublabel={asset.assetDescription}
                          onClick={
                            onNavigate
                              ? () => onNavigate('asset', asset.id, `${asset.assetCode}`)
                              : undefined
                          }
                        />
                        <span className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate hidden sm:inline">
                          {asset.building}
                          {relationship === 'inherited' ? ' · via job' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canLinkRecords && canUnlink && onUnlinkRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onUnlinkRecord({
                                sourceType: entityType,
                                sourceId: entityId,
                                targetType: 'asset',
                                targetId: asset.id,
                              })
                            }
                            className="p-1 text-[#6B7280] hover:text-rose-700 dark:hover:text-rose-400 rounded cursor-pointer"
                            title={`Unlink ${asset.assetCode}`}
                            aria-label={`Unlink ${asset.assetCode}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('asset', asset.id, asset.assetCode)}
                            className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-slate-100 rounded cursor-pointer"
                            aria-label={`Open ${asset.assetCode}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PPM Schedules Group */}
          {showPpms && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>PPM Schedules</span>
                </span>
                <span className="font-mono">{connected.counts.ppms}</span>
              </div>
              {connected.ppms.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-500">0 linked</p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {connected.ppms.map(({ ppm, asset, relationship, canUnlink }) => (
                    <div
                      key={ppm.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EntityChip
                          type="ppm"
                          id={ppm.id}
                          label={ppm.regimeName}
                          sublabel={ppm.frequency}
                          onClick={
                            onNavigate
                              ? () => onNavigate('ppm', ppm.id, ppm.regimeName)
                              : undefined
                          }
                        />
                        <span className="font-mono text-[11px] text-[#6B7280] dark:text-slate-400 shrink-0">
                          {ppm.nextDueDate || 'TBC'}
                          {asset && entityType !== 'asset' ? ` · ${asset.assetCode}` : ''}
                          {relationship === 'source' ? ' · source' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canLinkRecords && canUnlink && onUnlinkRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onUnlinkRecord({
                                sourceType: entityType,
                                sourceId: entityId,
                                targetType: 'ppm',
                                targetId: ppm.id,
                              })
                            }
                            className="p-1 text-[#6B7280] hover:text-rose-700 dark:hover:text-rose-400 rounded cursor-pointer"
                            title={`Unlink ${ppm.regimeName}`}
                            aria-label={`Unlink ${ppm.regimeName}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('ppm', ppm.id, ppm.regimeName)}
                            className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-slate-100 rounded cursor-pointer"
                            aria-label={`Open ${ppm.regimeName}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Call-Outs & Reactive Work Orders Group */}
          {showWorkOrders && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Call-Outs &amp; Reactive Work Orders</span>
                </span>
                <span className="font-mono">{connected.counts.workOrders}</span>
              </div>
              {connected.counts.workOrders === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-500">0 linked</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {connected.callouts.map(({ callout, canUnlink }) => (
                    <div
                      key={`co-${callout.id}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EntityChip
                          type="callout"
                          id={callout.id}
                          label={callout.referenceNumber}
                          sublabel={callout.defectDescription}
                          onClick={
                            onNavigate
                              ? () => onNavigate('callout', callout.id, callout.referenceNumber)
                              : undefined
                          }
                        />
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            callout.status === 'closed'
                              ? 'text-[#6B7280] dark:text-slate-400'
                              : callout.priority === 'Emergency'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {callout.status === 'closed' ? 'Closed' : callout.status === 'ongoing' ? 'Ongoing' : 'Dispatched'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canLinkRecords && canUnlink && onUnlinkRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onUnlinkRecord({
                                sourceType: entityType,
                                sourceId: entityId,
                                targetType: 'callout',
                                targetId: callout.id,
                              })
                            }
                            className="p-1 text-[#6B7280] hover:text-rose-700 dark:hover:text-rose-400 rounded cursor-pointer"
                            title={`Unlink ${callout.referenceNumber}`}
                            aria-label={`Unlink ${callout.referenceNumber}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('callout', callout.id, callout.referenceNumber)
                            }
                            className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-slate-100 rounded cursor-pointer"
                            aria-label={`Open ${callout.referenceNumber}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {connected.reactiveJobs.map(({ job, canUnlink }) => (
                    <div
                      key={`rj-${job.id}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EntityChip
                          type="reactive"
                          id={job.id}
                          label={job.referenceNumber}
                          sublabel={job.description}
                          onClick={
                            onNavigate
                              ? () => onNavigate('reactive', job.id, job.referenceNumber)
                              : undefined
                          }
                        />
                        <span className="text-[11px] text-[#6B7280] dark:text-slate-400 capitalize shrink-0">
                          {job.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canLinkRecords && canUnlink && onUnlinkRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onUnlinkRecord({
                                sourceType: entityType,
                                sourceId: entityId,
                                targetType: 'reactive',
                                targetId: job.id,
                              })
                            }
                            className="p-1 text-[#6B7280] hover:text-rose-700 dark:hover:text-rose-400 rounded cursor-pointer"
                            title={`Unlink ${job.referenceNumber}`}
                            aria-label={`Unlink ${job.referenceNumber}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('reactive', job.id, job.referenceNumber)
                            }
                            className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-slate-100 rounded cursor-pointer"
                            aria-label={`Open ${job.referenceNumber}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Purchase Orders Group */}
          {showPos && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Purchase Orders</span>
                </span>
                <span className="font-mono">
                  {connected.counts.purchaseOrders}
                  {connected.costSummary.totalGrossGbp > 0
                    ? ` · ${formatGbp(connected.costSummary.totalGrossGbp)}`
                    : ''}
                </span>
              </div>
              {connected.purchaseOrders.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-500">0 linked</p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {connected.purchaseOrders.map(({ po, relationship, canUnlink }) => (
                    <div
                      key={po.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EntityChip
                          type="po"
                          id={po.id}
                          label={po.poNumber}
                          sublabel={po.title}
                          onClick={
                            onNavigate
                              ? () => onNavigate('po', po.id, po.poNumber)
                              : undefined
                          }
                        />
                        <span className="font-mono text-[11px] font-semibold text-[#111827] dark:text-slate-200 shrink-0">
                          {formatGbp(po.grossAmount)}
                        </span>
                        {relationship === 'inherited' && (
                          <span className="text-[10px] text-[#6B7280] dark:text-slate-400 shrink-0">
                            via job
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canLinkRecords && canUnlink && onUnlinkRecord && (
                          <button
                            type="button"
                            onClick={() =>
                              onUnlinkRecord({
                                sourceType: entityType,
                                sourceId: entityId,
                                targetType: 'po',
                                targetId: po.id,
                              })
                            }
                            className="p-1 text-[#6B7280] hover:text-rose-700 dark:hover:text-rose-400 rounded cursor-pointer"
                            title={`Unlink ${po.poNumber}`}
                            aria-label={`Unlink ${po.poNumber}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('po', po.id, po.poNumber)}
                            className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-slate-100 rounded cursor-pointer"
                            aria-label={`Open ${po.poNumber}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* In-House Personal Jobs */}
          {entityType !== 'personal_job' && connected.personalJobs.length > 0 && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>In-House Jobs</span>
                </span>
                <span className="font-mono">{connected.counts.personalJobs}</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {connected.personalJobs.map(({ job }) => (
                  <div key={job.id} className="flex items-center justify-between gap-2 text-xs">
                    <EntityChip
                      type="personal_job"
                      id={job.id}
                      label={job.title}
                      sublabel={`${job.stage} · ${job.ownerName}`}
                      onClick={
                        onNavigate
                          ? () => onNavigate('personal_job', job.id, job.title)
                          : undefined
                      }
                    />
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('personal_job', job.id, job.title)}
                        className="p-1 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer"
                        aria-label={`Open ${job.title}`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Linked Contractor Quotes */}
          {entityType !== 'quote' && connected.quotes.length > 0 && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Contractor Quotes</span>
                </span>
                <span className="font-mono">{connected.counts.quotes}</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {connected.quotes.map(({ quote }) => (
                  <div key={quote.id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <EntityChip
                        type="quote"
                        id={quote.id}
                        label={`${quote.quoteNumber} v${quote.version}`}
                        sublabel={quote.contractorName}
                        onClick={
                          onNavigate
                            ? () => onNavigate('quote', quote.id, `${quote.quoteNumber} v${quote.version}`)
                            : undefined
                        }
                      />
                      <span className="font-mono text-[11px] font-semibold text-[#111827] shrink-0">
                        {formatGbp(quote.grossAmount)}
                      </span>
                    </div>
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('quote', quote.id, `${quote.quoteNumber} v${quote.version}`)}
                        className="p-1 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer"
                        aria-label={`Open ${quote.quoteNumber}`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Linked Cost Code Budgets */}
          {entityType !== 'cost_code' && connected.costCodes.length > 0 && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <PoundSterling className="w-3.5 h-3.5" />
                  <span>Cost Code Budgets</span>
                </span>
                <span className="font-mono">{connected.counts.costCodes}</span>
              </div>
              <div className="space-y-1.5">
                {connected.costCodes.map(({ costCode, utilizationPct, committedGbp }) => (
                  <div key={costCode.id} className="flex items-center justify-between gap-2 text-xs">
                    <EntityChip
                      type="cost_code"
                      id={costCode.id}
                      label={`${costCode.code} · ${costCode.name}`}
                      sublabel={`${formatGbp(committedGbp)} (${utilizationPct}% of budget)`}
                      onClick={
                        onOpenConnectionMap
                          ? () => onOpenConnectionMap('cost_code', costCode.id, `${costCode.code} · ${costCode.name}`)
                          : onNavigate
                          ? () => onNavigate('cost_code', costCode.id, `${costCode.code} · ${costCode.name}`)
                          : undefined
                      }
                    />
                    <span className="font-mono text-[11px] font-semibold text-[#6B7280] shrink-0">
                      {utilizationPct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Linked Compliance Vault Certificates */}
          {entityType !== 'document' && connected.documents.length > 0 && (
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <FileBadge2 className="w-3.5 h-3.5" />
                  <span>Compliance Certificates</span>
                </span>
                <span className="font-mono">{connected.counts.documents}</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {connected.documents.map(({ document: doc }) => (
                  <div key={doc.id} className="flex items-center justify-between gap-2 text-xs">
                    <EntityChip
                      type="document"
                      id={doc.id}
                      label={doc.title || doc.fileName}
                      sublabel={doc.expiryDate ? `Exp ${doc.expiryDate}` : doc.category.replace(/_/g, ' ')}
                      onClick={
                        onNavigate
                          ? () => onNavigate('document', doc.id, doc.title || doc.fileName)
                          : undefined
                      }
                    />
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('document', doc.id, doc.title || doc.fileName)}
                        className="p-1 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer"
                        aria-label={`Open ${doc.title || doc.fileName}`}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
