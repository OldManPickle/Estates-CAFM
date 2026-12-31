import React, { useMemo, useState } from 'react';
import { AlertTriangle, Package, Plus, RefreshCw, ShoppingCart, Trash2 } from 'lucide-react';
import type { InventorySkuItem } from '../../types';
import type { PurchaseOrderPrefillContext } from './PurchaseOrderModal';
import { formatGbp } from '../../services/jobCostingService';

interface SparesInventoryPanelProps {
  skus: InventorySkuItem[];
  orgId: string;
  canEdit: boolean;
  onSaveSku: (sku: InventorySkuItem) => Promise<void> | void;
  onDeleteSku: (skuId: string) => Promise<void> | void;
  onCreateRestockPo?: (prefill: PurchaseOrderPrefillContext) => void;
}

export const SparesInventoryPanel: React.FC<SparesInventoryPanelProps> = ({
  skus,
  orgId,
  canEdit,
  onSaveSku,
  onDeleteSku,
  onCreateRestockPo,
}) => {
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [skuCode, setSkuCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('HVAC');
  const [quantityOnHand, setQuantityOnHand] = useState('10');
  const [reorderLevel, setReorderLevel] = useState('3');
  const [unitCostGbp, setUnitCostGbp] = useState('25.00');
  const [binLocation, setBinLocation] = useState('');
  const [preferredSupplierName, setPreferredSupplierName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skus
      .filter((s) => (!lowStockOnly ? true : s.quantityOnHand <= s.reorderLevel))
      .filter((s) => {
        if (!q) return true;
        return [s.skuCode, s.name, s.category, s.binLocation, s.preferredSupplierName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const aLow = a.quantityOnHand <= a.reorderLevel ? 0 : 1;
        const bLow = b.quantityOnHand <= b.reorderLevel ? 0 : 1;
        if (aLow !== bLow) return aLow - bLow;
        return a.skuCode.localeCompare(b.skuCode);
      });
  }, [skus, search, lowStockOnly]);

  const lowStockCount = useMemo(
    () => skus.filter((s) => s.quantityOnHand <= s.reorderLevel).length,
    [skus]
  );

  const totalStockValue = useMemo(
    () => skus.reduce((sum, s) => sum + s.quantityOnHand * s.unitCostGbp, 0),
    [skus]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skuCode.trim() || !name.trim()) return;
    await onSaveSku({
      id: `sku-${skuCode.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-')}-${Date.now().toString(36)}`,
      orgId,
      skuCode: skuCode.trim().toUpperCase(),
      name: name.trim(),
      category: category.trim() || 'General',
      unit: 'each',
      quantityOnHand: Math.max(0, Math.round(Number(quantityOnHand) || 0)),
      reorderLevel: Math.max(0, Math.round(Number(reorderLevel) || 0)),
      unitCostGbp: Math.max(0, Number(unitCostGbp) || 0),
      binLocation: binLocation.trim() || undefined,
      preferredSupplierName: preferredSupplierName.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setSkuCode('');
    setName('');
    setBinLocation('');
    setPreferredSupplierName('');
    setShowAddForm(false);
  };

  return (
    <div id="spares-inventory-panel" className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Active SKUs
          </p>
          <p className="text-2xl font-bold text-[#111827] mt-1 font-mono">{skus.length}</p>
          <p className="text-xs text-[#6B7280] mt-0.5">Auto-deducted on Engineer barcode scan</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Stock Holding Value
          </p>
          <p className="text-2xl font-bold text-[#111827] mt-1 font-mono">
            {formatGbp(totalStockValue)}
          </p>
          <p className="text-xs text-[#6B7280] mt-0.5">Rolls directly into Asset 360° TCO</p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            lowStockCount > 0 ? 'border-amber-300 bg-amber-50/70' : 'border-[#E5E7EB] bg-white'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Low-Stock Reorder Alerts
          </p>
          <p
            className={`text-2xl font-bold mt-1 font-mono ${
              lowStockCount > 0 ? 'text-amber-800' : 'text-[#111827]'
            }`}
          >
            {lowStockCount}
          </p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {lowStockCount > 0 ? 'At or below minimum stock level' : 'All critical spares above minimum'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU code, description, bin, or supplier..."
              className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-[#F8F9FA] text-[#111827]"
            />
            <button
              type="button"
              onClick={() => setLowStockOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                lowStockOnly
                  ? 'bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-white border-[#E5E7EB] text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Low Stock Only ({lowStockCount})</span>
            </button>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] hover:bg-black text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Spare / SKU</span>
            </button>
          )}
        </div>

        {showAddForm && canEdit && (
          <form
            onSubmit={handleAdd}
            className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <div>
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">SKU / Barcode *</label>
              <input
                type="text"
                required
                value={skuCode}
                onChange={(e) => setSkuCode(e.target.value)}
                placeholder="e.g. BELT-B52"
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Item Description *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Boiler Ignition Electrode Kit"
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white"
              >
                <option value="HVAC">HVAC</option>
                <option value="Plumbing">Plumbing</option>
                <option value="Electrical">Electrical</option>
                <option value="Fire/Safety">Fire/Safety</option>
                <option value="Fabric">Fabric</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Qty On Hand</label>
              <input
                type="number"
                min={0}
                value={quantityOnHand}
                onChange={(e) => setQuantityOnHand(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Min Reorder Level</label>
              <input
                type="number"
                min={0}
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Unit Cost (£)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={unitCostGbp}
                onChange={(e) => setUnitCostGbp(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Bin / Stores Location</label>
              <input
                type="text"
                value={binLocation}
                onChange={(e) => setBinLocation(e.target.value)}
                placeholder="e.g. Plant Room Bay B2"
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-[#111827] mb-1">Preferred Supplier</label>
              <input
                type="text"
                value={preferredSupplierName}
                onChange={(e) => setPreferredSupplierName(e.target.value)}
                placeholder="e.g. Wolseley UK / CEF"
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5E7EB] rounded-lg bg-white"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 py-1.5 px-3 rounded-lg bg-[#111827] text-white text-xs font-semibold cursor-pointer"
              >
                Save SKU
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="py-1.5 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#6B7280] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7280]">
              <Package className="w-6 h-6 mx-auto mb-2 opacity-40" />
              No spare parts match your current filter.
            </div>
          ) : (
            filtered.map((sku) => {
              const isLow = sku.quantityOnHand <= sku.reorderLevel;
              return (
                <div
                  key={sku.id}
                  className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    isLow ? 'bg-amber-50/40' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#111827] bg-[#F3F4F6] px-2 py-0.5 rounded border border-[#E5E7EB]">
                        {sku.skuCode}
                      </span>
                      <span className="text-sm font-semibold text-[#111827]">{sku.name}</span>
                      {isLow && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Reorder Needed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6B7280]">
                      {sku.category}
                      {sku.binLocation ? ` · ${sku.binLocation}` : ''}
                      {sku.preferredSupplierName ? ` · Supplier: ${sku.preferredSupplierName}` : ''}
                      {' · '}Unit Cost: <strong className="text-[#111827]">{formatGbp(sku.unitCostGbp)}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-mono font-bold text-[#111827]">
                        {sku.quantityOnHand} {sku.unit}
                      </div>
                      <div className="text-[10px] text-[#6B7280]">Min {sku.reorderLevel}</div>
                    </div>

                    {canEdit && (
                      <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            void onSaveSku({
                              ...sku,
                              quantityOnHand: Math.max(0, sku.quantityOnHand - 1),
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="px-2 py-1 text-xs font-bold text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
                          title="Deduct 1"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onSaveSku({
                              ...sku,
                              quantityOnHand: sku.quantityOnHand + 1,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="px-2 py-1 text-xs font-bold text-[#111827] hover:bg-[#F3F4F6] border-l border-[#E5E7EB] cursor-pointer"
                          title="Goods-in +1"
                        >
                          +
                        </button>
                      </div>
                    )}

                    {canEdit && onCreateRestockPo && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateRestockPo({
                            sourceType: 'general',
                            title: `Stock Replenishment: ${sku.skuCode} — ${sku.name}`,
                            contractorName: sku.preferredSupplierName,
                            description: `Restock ${Math.max(5, sku.reorderLevel * 2)} × ${sku.name} (${sku.skuCode}) @ ${formatGbp(sku.unitCostGbp)} each.`,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Restock PO</span>
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void onDeleteSku(sku.id)}
                        className="p-1.5 rounded-lg text-[#6B7280] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete SKU"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
