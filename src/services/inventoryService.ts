import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db, isFirestoreQuotaError, isQuotaCooldownActive, markQuotaExceededNow } from '../firebase';
import type { InventorySkuItem } from '../types';
import {
  DEFAULT_COMPANY_ID,
  getActiveCompanyId,
  sanitizeCompanyId,
  scopedStorageKey,
} from '../utils/companyContext';
import { sanitizeDocId } from '../utils/storage';

export const INVENTORY_STORAGE_KEY_BASE = 'estates_cafm_inventory_skus_v1';

const STARTER_FM_SKUS: Array<Omit<InventorySkuItem, 'orgId' | 'updatedAt'>> = [
  {
    id: 'sku-belt-a42',
    skuCode: 'BELT-A42',
    name: 'AHU Drive V-Belt (A42 Section)',
    category: 'HVAC',
    unit: 'each',
    quantityOnHand: 12,
    reorderLevel: 4,
    unitCostGbp: 18.5,
    binLocation: 'Plant Stores · Bay A1',
    preferredSupplierName: 'Wolseley Climate',
  },
  {
    id: 'sku-filt-g4',
    skuCode: 'FILT-G4-592',
    name: 'G4 Panel Filter 592×592×48mm',
    category: 'HVAC',
    unit: 'each',
    quantityOnHand: 18,
    reorderLevel: 6,
    unitCostGbp: 11.2,
    binLocation: 'Plant Stores · Bay A3',
    preferredSupplierName: 'JASUN Envirocare',
  },
  {
    id: 'sku-valv-tmv3',
    skuCode: 'VALV-TMV3-15',
    name: 'TMV3 Thermostatic Mixing Valve 15mm',
    category: 'Plumbing',
    unit: 'each',
    quantityOnHand: 5,
    reorderLevel: 2,
    unitCostGbp: 64.0,
    binLocation: 'Plumbing Rack · B2',
    preferredSupplierName: 'City Plumbing UK',
  },
  {
    id: 'sku-lamp-emled',
    skuCode: 'LED-EM-3W',
    name: '3W Non-Maintained Emergency LED Bulkhead',
    category: 'Electrical',
    unit: 'each',
    quantityOnHand: 9,
    reorderLevel: 3,
    unitCostGbp: 29.5,
    binLocation: 'Electrical Cage · C1',
    preferredSupplierName: 'CEF Electrical',
  },
  {
    id: 'sku-batt-12v7',
    skuCode: 'BATT-12V-7AH',
    name: 'Fire Panel SLA Standby Battery 12V 7Ah',
    category: 'Fire/Safety',
    unit: 'each',
    quantityOnHand: 4,
    reorderLevel: 3,
    unitCostGbp: 24.0,
    binLocation: 'Compliance Cabinet · D1',
    preferredSupplierName: 'ADI Global UK',
  },
  {
    id: 'sku-seal-pump',
    skuCode: 'SEAL-PUMP-22',
    name: 'LTHW Circulator Pump Mechanical Seal Kit',
    category: 'HVAC',
    unit: 'kit',
    quantityOnHand: 3,
    reorderLevel: 2,
    unitCostGbp: 48.0,
    binLocation: 'Plant Stores · Bay A2',
    preferredSupplierName: 'Grundfos Spares UK',
  },
];

function getInventoryCollectionRef(companyId: string) {
  const cid = sanitizeCompanyId(companyId);
  return cid === DEFAULT_COMPANY_ID
    ? collection(db, 'inventory_skus')
    : collection(db, 'companies', cid, 'inventory_skus');
}

function getInventoryDocRef(companyId: string, skuId: string) {
  const cid = sanitizeCompanyId(companyId);
  const safeId = sanitizeDocId(skuId);
  return cid === DEFAULT_COMPANY_ID
    ? doc(db, 'inventory_skus', safeId)
    : doc(db, 'companies', cid, 'inventory_skus', safeId);
}

export function buildStarterInventorySkus(companyId: string): InventorySkuItem[] {
  const cid = sanitizeCompanyId(companyId);
  const nowIso = new Date().toISOString();
  return STARTER_FM_SKUS.map((item) => ({
    ...item,
    orgId: cid,
    updatedAt: nowIso,
  }));
}

export function loadLocalInventorySkus(companyId?: string): InventorySkuItem[] {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  try {
    const raw = localStorage.getItem(scopedStorageKey(INVENTORY_STORAGE_KEY_BASE, cid));
    if (!raw) return buildStarterInventorySkus(cid);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as InventorySkuItem[];
    }
  } catch {
    // Fall back to starter SKUs
  }
  return buildStarterInventorySkus(cid);
}

export function saveLocalInventorySkus(items: InventorySkuItem[], companyId?: string): void {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  try {
    localStorage.setItem(scopedStorageKey(INVENTORY_STORAGE_KEY_BASE, cid), JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchAllCompanyInventorySkus(
  companyId?: string,
  options?: { isDemoMode?: boolean }
): Promise<InventorySkuItem[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalInventorySkus(cid);
  if (options?.isDemoMode || isQuotaCooldownActive()) return local;
  try {
    const snap = await getDocs(getInventoryCollectionRef(cid));
    if (snap.empty) return local;
    const cloud = snap.docs
      .map((d) => ({ ...(d.data() as InventorySkuItem), id: d.id, orgId: cid }))
      .sort((a, b) => a.skuCode.localeCompare(b.skuCode));
    saveLocalInventorySkus(cloud, cid);
    return cloud;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    return local;
  }
}

export async function upsertInventorySku(
  item: InventorySkuItem,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<InventorySkuItem> {
  const cid = sanitizeCompanyId(options?.companyId || item.orgId || getActiveCompanyId());
  const nowIso = new Date().toISOString();
  const clean: InventorySkuItem = {
    ...item,
    id: sanitizeDocId(item.id || `sku-${item.skuCode.toLowerCase()}`),
    orgId: cid,
    skuCode: item.skuCode.trim().toUpperCase().slice(0, 64),
    name: item.name.trim().slice(0, 160),
    category: (item.category || 'General').trim().slice(0, 64),
    unit: (item.unit || 'each').trim().slice(0, 32),
    quantityOnHand: Math.max(0, Math.round(Number(item.quantityOnHand) || 0)),
    reorderLevel: Math.max(0, Math.round(Number(item.reorderLevel) || 0)),
    unitCostGbp: Math.max(0, Math.round((Number(item.unitCostGbp) || 0) * 100) / 100),
    ...(item.binLocation?.trim() ? { binLocation: item.binLocation.trim().slice(0, 120) } : {}),
    ...(item.preferredSupplierName?.trim()
      ? { preferredSupplierName: item.preferredSupplierName.trim().slice(0, 160) }
      : {}),
    updatedAt: nowIso,
    ...(item.updatedBy?.trim() ? { updatedBy: item.updatedBy.trim().slice(0, 128) } : {}),
  };

  const existing = loadLocalInventorySkus(cid).filter((s) => s.id !== clean.id);
  saveLocalInventorySkus([clean, ...existing], cid);

  if (!options?.isDemoMode && !isQuotaCooldownActive()) {
    try {
      await setDoc(getInventoryDocRef(cid, clean.id), clean);
    } catch (err) {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      console.warn('[Inventory] Cloud SKU save deferred:', err);
    }
  }
  return clean;
}

export async function deleteInventorySku(
  skuId: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  const remaining = loadLocalInventorySkus(cid).filter((s) => s.id !== skuId);
  saveLocalInventorySkus(remaining, cid);

  if (!options?.isDemoMode && !isQuotaCooldownActive()) {
    try {
      await deleteDoc(getInventoryDocRef(cid, skuId));
    } catch (err) {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    }
  }
}

export interface StockConsumptionResult {
  matchedSku: InventorySkuItem | null;
  updatedSku: InventorySkuItem | null;
  unitCostGbp: number;
  lineCostGbp: number;
  isNowLowStock: boolean;
}

/**
 * Matches a scanned barcode / SKU code against company spares stock, deducts quantityOnHand,
 * and returns the exact unit & total parts cost to roll up onto the job and Asset 360°.
 */
export async function consumeInventorySkuStock(
  skus: InventorySkuItem[],
  codeOrId: string,
  quantity: number,
  actorName: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<StockConsumptionResult> {
  const needle = codeOrId.trim().toLowerCase();
  const matched = skus.find(
    (s) =>
      s.id.toLowerCase() === needle ||
      s.skuCode.trim().toLowerCase() === needle
  );
  if (!matched) {
    return {
      matchedSku: null,
      updatedSku: null,
      unitCostGbp: 0,
      lineCostGbp: 0,
      isNowLowStock: false,
    };
  }
  const safeQty = Math.max(1, Math.round(quantity || 1));
  const nextQty = Math.max(0, matched.quantityOnHand - safeQty);
  const updatedSku = await upsertInventorySku(
    {
      ...matched,
      quantityOnHand: nextQty,
      updatedBy: actorName,
    },
    options
  );
  const lineCostGbp = Math.round(matched.unitCostGbp * safeQty * 100) / 100;
  return {
    matchedSku: matched,
    updatedSku,
    unitCostGbp: matched.unitCostGbp,
    lineCostGbp,
    isNowLowStock: updatedSku.quantityOnHand <= updatedSku.reorderLevel,
  };
}

export function getLowStockSkus(skus: InventorySkuItem[]): InventorySkuItem[] {
  return skus.filter((s) => s.quantityOnHand <= s.reorderLevel);
}
