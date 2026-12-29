import React, { useMemo, useState } from 'react';
import {
  Box,
  Equal,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { AssetItem, PurchaseOrderAssetAllocation } from '../../types';
import { formatGbp } from '../../services/jobCostingService';
import {
  buildEqualAssetCostAllocations,
  updateAllocationAmount,
  updateAllocationPercent,
} from '../../utils/assetCostAllocation';

interface MultiAssetCostAllocationCardProps {
  assets: AssetItem[];
  allocations: PurchaseOrderAssetAllocation[];
  grossAmountGbp: number;
  onChange: (next: PurchaseOrderAssetAllocation[]) => void;
  onInspectAsset?: (assetId: string, assetCode: string) => void;
}

const SEGMENT_COLORS = [
  'bg-[#111827]',
  'bg-[#4B5563]',
  'bg-[#0D9488]',
  'bg-[#64748B]',
  'bg-[#9CA3AF]',
];

export const MultiAssetCostAllocationCard: React.FC<MultiAssetCostAllocationCardProps> = ({
  assets,
  allocations,
  grossAmountGbp,
  onChange,
  onInspectAsset,
}) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [search, setSearch] = useState('');

  const totalPct = useMemo(
    () => Math.round(allocations.reduce((sum, a) => sum + (Number(a.percent) || 0), 0) * 100) / 100,
    [allocations]
  );

  const totalAllocatedGbp = useMemo(
    () =>
      Math.round(allocations.reduce((sum, a) => sum + (Number(a.amountGbp) || 0), 0) * 100) / 100,
    [allocations]
  );

  const isBalanced = allocations.length === 0 || Math.abs(totalPct - 100) <= 0.1;

  const availableAssets = useMemo(() => {
    const existingIds = new Set(allocations.map((a) => a.assetId));
    const q = search.trim().toLowerCase();
    return assets
      .filter((a) => !a.isVirtualParent && !existingIds.has(a.id))
      .filter(
        (a) =>
          !q ||
          `${a.assetCode} ${a.assetDescription} ${a.building} ${a.location || ''}`
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 30);
  }, [assets, allocations, search]);

  const handleAddAsset = (asset: AssetItem) => {
    const currentAssets = allocations
      .map((al) => assets.find((a) => a.id === al.assetId) || {
        id: al.assetId,
        assetCode: al.assetCode,
        assetDescription: al.assetDescription || '',
        building: al.building || '',
      });
    const next = buildEqualAssetCostAllocations([...currentAssets, asset], grossAmountGbp);
    onChange(next);
    setSearch('');
    setIsPickerOpen(false);
  };

  const handleRemoveAsset = (assetId: string) => {
    const remaining = allocations
      .filter((al) => al.assetId !== assetId)
      .map((al) => assets.find((a) => a.id === al.assetId) || {
        id: al.assetId,
        assetCode: al.assetCode,
        assetDescription: al.assetDescription || '',
        building: al.building || '',
      });
    onChange(buildEqualAssetCostAllocations(remaining, grossAmountGbp));
  };

  const handleEqualize = () => {
    const mapped = allocations.map(
      (al) =>
        assets.find((a) => a.id === al.assetId) || {
          id: al.assetId,
          assetCode: al.assetCode,
          assetDescription: al.assetDescription || '',
          building: al.building || '',
        }
    );
    onChange(buildEqualAssetCostAllocations(mapped, grossAmountGbp));
  };

  return (
    <section
      id="po-multi-asset-cost-allocation"
      className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Box className="w-4 h-4 text-[#111827] shrink-0" />
          <div>
            <h3 className="text-xs font-bold text-[#111827]">
              Multi-Asset Cost Allocation ({allocations.length}{' '}
              {allocations.length === 1 ? 'Linked Asset' : 'Linked Assets'})
            </h3>
            <p className="text-[11px] text-[#6B7280]">
              Split one PO across multiple assets so Asset 360° &amp; TCO spend stays exact
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {allocations.length > 0 && (
            <span
              className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border ${
                isBalanced
                  ? 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {totalPct.toFixed(0)}% · {formatGbp(totalAllocatedGbp)}
            </span>
          )}
          {allocations.length > 1 && (
            <button
              type="button"
              onClick={handleEqualize}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[11px] font-semibold text-[#111827] cursor-pointer"
              title="Distribute PO total evenly across all linked assets"
            >
              <Equal className="w-3 h-3 text-[#6B7280]" />
              Equal Split
            </button>
          )}
        </div>
      </div>

      {/* Proportional Stacked Split Bar */}
      {allocations.length > 0 && (
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden flex">
            {allocations.map((alloc, idx) => (
              <div
                key={alloc.assetId}
                className={`h-full transition-all ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                style={{ width: `${Math.max(0, Math.min(100, alloc.percent))}%` }}
                title={`${alloc.assetCode}: ${alloc.percent}% (${formatGbp(alloc.amountGbp)})`}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B7280]">
            {allocations.map((alloc, idx) => (
              <span key={alloc.assetId} className="inline-flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                />
                <span className="font-mono font-semibold text-[#111827]">{alloc.assetCode}</span>
                <span>({alloc.percent}%)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Per-Asset Editable Allocation Rows */}
      {allocations.length > 0 ? (
        <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg overflow-hidden">
          {allocations.map((alloc) => (
            <div
              key={alloc.assetId}
              className="px-3 py-2.5 bg-[#F8F9FA]/60 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInspectAsset?.(alloc.assetId, alloc.assetCode)}
                    disabled={!onInspectAsset}
                    className={`text-xs font-bold text-[#111827] truncate inline-flex items-center gap-1 ${
                      onInspectAsset ? 'hover:underline cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span className="font-mono">{alloc.assetCode}</span>
                    {alloc.assetDescription ? ` · ${alloc.assetDescription}` : ''}
                    {onInspectAsset && <ExternalLink className="w-3 h-3 text-[#6B7280] shrink-0" />}
                  </button>
                </div>
                {alloc.building && (
                  <div className="text-[11px] text-[#6B7280] truncate">{alloc.building}</div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center border border-[#E5E7EB] rounded-lg bg-white overflow-hidden">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    aria-label={`${alloc.assetCode} allocation percentage`}
                    value={alloc.percent}
                    onChange={(e) =>
                      onChange(
                        updateAllocationPercent(
                          allocations,
                          alloc.assetId,
                          Number(e.target.value) || 0,
                          grossAmountGbp
                        )
                      )
                    }
                    className="w-16 px-2 py-1 text-xs font-mono text-right text-[#111827] focus:outline-none"
                  />
                  <span className="px-2 py-1 text-[11px] font-semibold text-[#6B7280] bg-[#F8F9FA] border-l border-[#E5E7EB]">
                    %
                  </span>
                </div>

                <div className="flex items-center border border-[#E5E7EB] rounded-lg bg-white overflow-hidden">
                  <span className="px-2 py-1 text-[11px] font-semibold text-[#6B7280] bg-[#F8F9FA] border-r border-[#E5E7EB]">
                    £
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    aria-label={`${alloc.assetCode} allocated GBP`}
                    value={alloc.amountGbp}
                    onChange={(e) =>
                      onChange(
                        updateAllocationAmount(
                          allocations,
                          alloc.assetId,
                          Number(e.target.value) || 0,
                          grossAmountGbp
                        )
                      )
                    }
                    className="w-24 px-2 py-1 text-xs font-mono text-right text-[#111827] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveAsset(alloc.assetId)}
                  className="p-1.5 text-[#6B7280] hover:text-rose-600 rounded-md cursor-pointer"
                  title={`Remove ${alloc.assetCode} from cost split`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[#E5E7EB] bg-[#F8F9FA] px-3.5 py-3 text-xs text-[#6B7280]">
          No assets allocated yet. Attach one or more assets below to track spend per unit.
        </div>
      )}

      {!isBalanced && (
        <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
          Allocation total is {totalPct.toFixed(1)}% (target 100%). Adjust percentages or click &ldquo;Equal Split&rdquo;.
        </div>
      )}

      {/* Attach Another Asset Trigger & Searchable Picker */}
      {isPickerOpen ? (
        <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] p-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search asset code, description, or building..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setIsPickerOpen(false);
                setSearch('');
              }}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              Done
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto divide-y divide-[#E5E7EB] bg-white border border-[#E5E7EB] rounded-lg">
            {availableAssets.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#6B7280]">No matching assets found.</div>
            ) : (
              availableAssets.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleAddAsset(a)}
                  className="w-full text-left px-3 py-2 hover:bg-[#F8F9FA] flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span className="truncate">
                    <strong className="font-mono text-[#111827]">{a.assetCode}</strong> ·{' '}
                    <span className="text-[#111827]">{a.assetDescription}</span>
                  </span>
                  <span className="text-[11px] text-[#6B7280] shrink-0">{a.building}</span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          id="po-attach-another-asset-btn"
          onClick={() => setIsPickerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 bg-white hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#6B7280]" />
          Attach Another Asset
        </button>
      )}
    </section>
  );
};
