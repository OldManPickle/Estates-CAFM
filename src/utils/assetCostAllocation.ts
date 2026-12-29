import type {
  AssetItem,
  PurchaseOrderAssetAllocation,
  PurchaseOrderRecord,
} from '../types';

function round2(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

/**
 * Rebalances a list of assets evenly across 100% and computes their exact GBP allocations,
 * absorbing any rounding penny onto the first asset so totals always sum to 100% and grossAmount.
 */
export function buildEqualAssetCostAllocations(
  assets: Pick<AssetItem, 'id' | 'assetCode' | 'assetDescription' | 'building'>[],
  grossAmountGbp: number
): PurchaseOrderAssetAllocation[] {
  const unique: Pick<AssetItem, 'id' | 'assetCode' | 'assetDescription' | 'building'>[] = [];
  const seen = new Set<string>();
  for (const a of assets) {
    if (!a?.id || seen.has(a.id)) continue;
    seen.add(a.id);
    unique.push(a);
  }
  if (unique.length === 0) return [];

  const safeGross = Math.max(0, round2(grossAmountGbp));
  const count = unique.length;
  const basePct = Math.floor((10000 / count)) / 100; // 2dp floor
  const pctRemainder = round2(100 - basePct * count);
  const baseAmt = Math.floor((safeGross * 100) / count) / 100;
  const amtRemainder = round2(safeGross - baseAmt * count);

  return unique.map((a, idx) => ({
    assetId: a.id,
    assetCode: a.assetCode,
    assetDescription: a.assetDescription,
    building: a.building,
    percent: idx === 0 ? round2(basePct + pctRemainder) : basePct,
    amountGbp: idx === 0 ? round2(baseAmt + amtRemainder) : baseAmt,
  }));
}

/**
 * Recomputes GBP amounts from percentages (preserving exact gross sum on first row if totalPct === 100).
 */
export function recomputeAllocationAmountsFromPercents(
  allocations: PurchaseOrderAssetAllocation[],
  grossAmountGbp: number
): PurchaseOrderAssetAllocation[] {
  if (allocations.length === 0) return [];
  const safeGross = Math.max(0, round2(grossAmountGbp));
  const totalPct = round2(allocations.reduce((s, a) => s + (Number(a.percent) || 0), 0));

  const next = allocations.map((a) => {
    const pct = Math.max(0, Math.min(100, round2(Number(a.percent) || 0)));
    return {
      ...a,
      percent: pct,
      amountGbp: round2((safeGross * pct) / 100),
    };
  });

  if (Math.abs(totalPct - 100) < 0.05 && next.length > 0) {
    const sumAmounts = round2(next.reduce((s, a) => s + a.amountGbp, 0));
    const diff = round2(safeGross - sumAmounts);
    if (diff !== 0) {
      next[0] = { ...next[0], amountGbp: round2(next[0].amountGbp + diff) };
    }
  }

  return next;
}

/**
 * Updates one asset's percentage while keeping its GBP amount in sync.
 */
export function updateAllocationPercent(
  allocations: PurchaseOrderAssetAllocation[],
  assetId: string,
  nextPercent: number,
  grossAmountGbp: number
): PurchaseOrderAssetAllocation[] {
  const safeGross = Math.max(0, round2(grossAmountGbp));
  const clamped = Math.max(0, Math.min(100, round2(nextPercent)));
  return allocations.map((a) =>
    a.assetId === assetId
      ? {
          ...a,
          percent: clamped,
          amountGbp: round2((safeGross * clamped) / 100),
        }
      : a
  );
}

/**
 * Updates one asset's GBP amount and recalculates its share percentage relative to grossAmountGbp.
 */
export function updateAllocationAmount(
  allocations: PurchaseOrderAssetAllocation[],
  assetId: string,
  nextAmountGbp: number,
  grossAmountGbp: number
): PurchaseOrderAssetAllocation[] {
  const safeGross = Math.max(0, round2(grossAmountGbp));
  const clampedAmt = Math.max(0, round2(nextAmountGbp));
  const pct = safeGross > 0 ? Math.min(100, round2((clampedAmt / safeGross) * 100)) : 0;
  return allocations.map((a) =>
    a.assetId === assetId
      ? {
          ...a,
          amountGbp: clampedAmt,
          percent: pct,
        }
      : a
  );
}

/**
 * Resolves the effective GBP share of a Purchase Order belonging to a specific asset.
 * - Uses explicit `assetCostAllocations` when present.
 * - Falls back to equal split across `assetId` + `additionalAssetIds` when multi-asset without explicit splits.
 * - Returns full `po.grossAmount` for single-asset POs.
 */
export function getPoAllocatedAmountForAsset(
  po: Pick<
    PurchaseOrderRecord,
    'assetId' | 'assetCode' | 'additionalAssetIds' | 'assetCostAllocations' | 'grossAmount'
  >,
  assetId: string,
  assetCode?: string
): { amountGbp: number; percent: number } {
  const gross = Math.max(0, round2(Number(po.grossAmount) || 0));

  if (Array.isArray(po.assetCostAllocations) && po.assetCostAllocations.length > 0) {
    const match = po.assetCostAllocations.find(
      (a) =>
        a.assetId === assetId ||
        (assetCode && a.assetCode.trim().toLowerCase() === assetCode.trim().toLowerCase())
    );
    if (match) {
      return {
        amountGbp: round2(match.amountGbp),
        percent: round2(match.percent),
      };
    }
  }

  const allIds = new Set<string>();
  if (po.assetId) allIds.add(po.assetId);
  if (Array.isArray(po.additionalAssetIds)) {
    for (const id of po.additionalAssetIds) {
      if (id) allIds.add(id);
    }
  }
  const matchesCode =
    Boolean(assetCode && po.assetCode) &&
    po.assetCode!.trim().toLowerCase() === assetCode!.trim().toLowerCase();

  if (allIds.size > 0 && !allIds.has(assetId) && !matchesCode) {
    return { amountGbp: 0, percent: 0 };
  }

  if (allIds.size <= 1) {
    return { amountGbp: gross, percent: 100 };
  }

  const sharePct = round2(100 / allIds.size);
  return {
    amountGbp: round2(gross / allIds.size),
    percent: sharePct,
  };
}
