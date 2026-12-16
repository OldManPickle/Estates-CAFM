import { AssetItem, CalloutRecord, ContractorSupplier } from '../types';
import {
  CreatePurchaseOrderInput,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from '../types/purchaseOrder';
import { ReactiveBreakdownJob } from '../types/reactiveJob';
import { sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';

const PO_STORAGE_BASE = 'estates_cafm_purchase_orders_v1';

function generatePoNumber(seq?: number): string {
  const year = new Date().getFullYear();
  const suffix =
    typeof seq === 'number'
      ? String(4100 + seq)
      : String(4200 + Math.floor(Math.random() * 5700));
  return `PO-${year}-${suffix}`;
}

/**
 * Seeds realistic, company-grounded Purchase Orders derived directly from the active
 * company's actual assets, contractors, callouts, and reactive jobs whenever no POs
 * exist yet in local storage for that company.
 */
export function buildInitialPurchaseOrdersForCompany(params: {
  companyId: string;
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
}): PurchaseOrderRecord[] {
  const { companyId, assets, contractors, callouts, reactiveJobs } = params;
  const cid = sanitizeCompanyId(companyId);
  const now = Date.now();
  const isoAgo = (hours: number) => new Date(now - hours * 3600 * 1000).toISOString();
  const isoAheadDate = (days: number) =>
    new Date(now + days * 86400 * 1000).toISOString().slice(0, 10);

  const physicalAssets = assets.filter((a) => !a.isVirtualParent);
  const getAsset = (i: number) => physicalAssets[i % Math.max(1, physicalAssets.length)];
  const getContractor = (i: number) => contractors[i % Math.max(1, contractors.length)];

  const records: PurchaseOrderRecord[] = [];

  // 1. Derive up to 2 POs from active/ongoing callouts that require parts
  const partsCallouts = callouts.filter((c) => c.status !== 'closed').slice(0, 2);
  partsCallouts.forEach((c, idx) => {
    const poNumber = generatePoNumber(10 + idx);
    const createdAt = c.calloutDateTime || isoAgo(18 + idx * 14);
    const amount = c.priority === 'Emergency' ? 1480 : 645;
    records.push({
      id: `po-${cid}-${poNumber.toLowerCase()}`,
      poNumber,
      companyId: cid,
      title: c.partsRequired
        ? `Parts & Remediation — ${c.partsRequired.slice(0, 72)}`
        : `Remedial Parts for ${c.assetDescription || c.referenceNumber}`,
      vendorId: c.contractorId,
      vendorName: c.contractorName || getContractor(idx)?.companyName || 'Specialist Trade Partner',
      tradeCategory: c.tradeCategory || 'Mechanical & Electrical',
      linkedWorkOrderRef: c.referenceNumber,
      linkedAssetId: c.assetId,
      linkedAssetCode: c.assetCode,
      building: c.building || 'Main Site',
      location: c.location || 'Plant Room',
      sfg20Tier: 'Statutory',
      costCentre: 'EST-REAC-402',
      amountGbp: amount,
      status: idx === 0 ? 'awaiting_approval' : 'approved',
      urgency: c.priority,
      requestedBy: c.loggedBy || 'Estates Operations',
      approvedBy: idx === 1 ? 'Estates Director' : undefined,
      approvedAt: idx === 1 ? isoAgo(6) : undefined,
      expectedDeliveryDate: isoAheadDate(idx === 0 ? 1 : 2),
      lineItems: [
        {
          id: `li-${idx}-1`,
          description: c.partsRequired || `Replacement assembly for ${c.assetCode || 'plant unit'}`,
          quantity: 1,
          unitPrice: Math.round(amount * 0.72),
        },
        {
          id: `li-${idx}-2`,
          description: 'Specialist engineer attendance & commissioning',
          quantity: 1,
          unitPrice: amount - Math.round(amount * 0.72),
        },
      ],
      auditLog: [
        {
          id: `aud-${idx}-1`,
          timestamp: createdAt,
          actor: c.loggedBy || 'Estates Helpdesk',
          action: 'PO Raised',
          note: `Linked to callout ${c.referenceNumber}`,
        },
        ...(idx === 1
          ? [
              {
                id: `aud-${idx}-2`,
                timestamp: isoAgo(6),
                actor: 'Estates Director',
                action: 'PO Approved',
                note: 'Approved within reactive SLA spend threshold.',
              },
            ]
          : []),
      ],
      createdAt,
      updatedAt: idx === 1 ? isoAgo(6) : createdAt,
    });
  });

  // 2. Derive a PO from a paused reactive job awaiting parts if present
  const pausedReactive = reactiveJobs.find((j) => j.status === 'ongoing' && j.isPaused);
  if (pausedReactive) {
    const poNumber = generatePoNumber(24);
    const vendor = getContractor(2);
    records.push({
      id: `po-${cid}-${poNumber.toLowerCase()}`,
      poNumber,
      companyId: cid,
      title: `Spares Order — ${pausedReactive.pauseReason || 'Awaiting parts'} (${pausedReactive.referenceNumber})`,
      vendorId: vendor?.id,
      vendorName: vendor?.companyName || 'Approved M&E Spares Supplier',
      tradeCategory: pausedReactive.category,
      linkedWorkOrderRef: pausedReactive.referenceNumber,
      linkedAssetId: pausedReactive.assetId,
      linkedAssetCode: pausedReactive.assetCode,
      building: pausedReactive.site,
      location: pausedReactive.location,
      sfg20Tier: pausedReactive.urgency === 'Emergency' ? 'Statutory' : 'Mandatory',
      costCentre: 'EST-REAC-402',
      amountGbp: 420,
      status: 'awaiting_approval',
      urgency: pausedReactive.urgency,
      requestedBy: pausedReactive.assignedEngineerName || 'Duty Engineer',
      expectedDeliveryDate: isoAheadDate(2),
      lineItems: [
        {
          id: 'li-rx-1',
          description: `Replacement spares for ${pausedReactive.referenceNumber}`,
          quantity: 1,
          unitPrice: 420,
        },
      ],
      auditLog: [
        {
          id: 'aud-rx-1',
          timestamp: pausedReactive.pausedAt || isoAgo(5),
          actor: pausedReactive.assignedEngineerName || 'Duty Engineer',
          action: 'PO Raised',
          note: `Auto-queued while ${pausedReactive.referenceNumber} is paused (${pausedReactive.pauseReason || 'Awaiting parts'}).`,
        },
      ],
      createdAt: pausedReactive.pausedAt || isoAgo(5),
      updatedAt: pausedReactive.updatedAt || isoAgo(4),
    });
  }

  // 3. Statutory PPM service POs (Goods Received & Two-Way Invoice Matched)
  const assetA = getAsset(0);
  const vendorA = getContractor(0);
  const poPpm1 = generatePoNumber(31);
  records.push({
    id: `po-${cid}-${poPpm1.toLowerCase()}`,
    poNumber: poPpm1,
    companyId: cid,
    title: assetA
      ? `Statutory SFG20 Service Pack — ${assetA.assetDescription.slice(0, 56)}`
      : 'Quarterly Statutory Plant Servicing & Certification',
    vendorId: vendorA?.id,
    vendorName: vendorA?.companyName || assetA?.assignedTo || 'Statutory Compliance Contractor',
    tradeCategory: vendorA?.tradeCategory || 'HVAC & Statutory',
    linkedAssetId: assetA?.id,
    linkedAssetCode: assetA?.assetCode,
    building: assetA?.building || 'Main Building',
    location: assetA?.location || 'Central Plant',
    sfg20Tier: assetA?.sfg20Tier || 'Statutory',
    costCentre: 'EST-PPM-101',
    amountGbp: 1850,
    status: 'goods_received',
    urgency: 'Routine',
    requestedBy: 'PPM Coordinator',
    approvedBy: 'Head of Estates',
    approvedAt: isoAgo(96),
    grnNumber: `GRN-${new Date().getFullYear()}-0814`,
    grnReceivedAt: isoAgo(20),
    expectedDeliveryDate: isoAheadDate(0),
    lineItems: [
      {
        id: 'li-ppm1-1',
        description: 'Statutory SFG20 inspection & test certification',
        quantity: 1,
        unitPrice: 1450,
      },
      {
        id: 'li-ppm1-2',
        description: 'Consumable filter & calibration kit',
        quantity: 2,
        unitPrice: 200,
      },
    ],
    auditLog: [
      { id: 'aud-p1-1', timestamp: isoAgo(120), actor: 'PPM Coordinator', action: 'PO Raised' },
      { id: 'aud-p1-2', timestamp: isoAgo(96), actor: 'Head of Estates', action: 'PO Approved' },
      {
        id: 'aud-p1-3',
        timestamp: isoAgo(20),
        actor: 'Site Engineer',
        action: 'GRN Recorded',
        note: `GRN-${new Date().getFullYear()}-0814 verified against service sheet.`,
      },
    ],
    createdAt: isoAgo(120),
    updatedAt: isoAgo(20),
  });

  const assetB = getAsset(1);
  const vendorB = getContractor(1);
  const poPpm2 = generatePoNumber(32);
  records.push({
    id: `po-${cid}-${poPpm2.toLowerCase()}`,
    poNumber: poPpm2,
    companyId: cid,
    title: assetB
      ? `Annual Compliance Verification — ${assetB.assetDescription.slice(0, 56)}`
      : 'Annual Fire & Life Safety Testing Contract',
    vendorId: vendorB?.id,
    vendorName: vendorB?.companyName || assetB?.assignedTo || 'Fire & Life Safety Partner',
    tradeCategory: vendorB?.tradeCategory || 'Fire & Security',
    linkedAssetId: assetB?.id,
    linkedAssetCode: assetB?.assetCode,
    building: assetB?.building || 'Main Building',
    location: assetB?.location || 'Core Risers',
    sfg20Tier: assetB?.sfg20Tier || 'Statutory',
    costCentre: 'EST-COMP-205',
    amountGbp: 2340,
    status: 'invoiced_matched',
    urgency: 'Routine',
    requestedBy: 'Estates Manager',
    approvedBy: 'Finance Controller',
    approvedAt: isoAgo(210),
    grnNumber: `GRN-${new Date().getFullYear()}-0792`,
    grnReceivedAt: isoAgo(140),
    invoiceNumber: `INV-88412`,
    invoiceMatchedAt: isoAgo(48),
    lineItems: [
      {
        id: 'li-ppm2-1',
        description: 'Annual statutory inspection & certificate upload',
        quantity: 1,
        unitPrice: 2340,
      },
    ],
    auditLog: [
      { id: 'aud-p2-1', timestamp: isoAgo(240), actor: 'Estates Manager', action: 'PO Raised' },
      { id: 'aud-p2-2', timestamp: isoAgo(210), actor: 'Finance Controller', action: 'PO Approved' },
      { id: 'aud-p2-3', timestamp: isoAgo(140), actor: 'Estates Manager', action: 'GRN Recorded' },
      {
        id: 'aud-p2-4',
        timestamp: isoAgo(48),
        actor: 'Accounts Payable',
        action: 'Two-Way Invoice Matched',
        note: 'INV-88412 reconciled with zero variance.',
      },
    ],
    createdAt: isoAgo(240),
    updatedAt: isoAgo(48),
  });

  // Always guarantee at least 1 PO awaiting approval so the Pulse Strip is live & testable
  if (!records.some((r) => r.status === 'awaiting_approval')) {
    const assetC = getAsset(2);
    const vendorC = getContractor(2);
    const poPending = generatePoNumber(41);
    records.unshift({
      id: `po-${cid}-${poPending.toLowerCase()}`,
      poNumber: poPending,
      companyId: cid,
      title: assetC
        ? `Urgent Replacement Spares — ${assetC.assetDescription.slice(0, 56)}`
        : 'Emergency Isolation Valve & Actuator Replacement',
      vendorId: vendorC?.id,
      vendorName: vendorC?.companyName || 'Approved Trade Contractor',
      tradeCategory: vendorC?.tradeCategory || 'HVAC',
      linkedAssetId: assetC?.id,
      linkedAssetCode: assetC?.assetCode,
      building: assetC?.building || 'Central Plant',
      location: assetC?.location || 'Plant Room',
      sfg20Tier: 'Statutory',
      costCentre: 'EST-REAC-402',
      amountGbp: 795,
      status: 'awaiting_approval',
      urgency: 'Urgent',
      requestedBy: 'Duty Estates Engineer',
      expectedDeliveryDate: isoAheadDate(2),
      lineItems: [
        {
          id: 'li-pend-1',
          description: 'OEM replacement control assembly & gasket kit',
          quantity: 1,
          unitPrice: 795,
        },
      ],
      auditLog: [
        {
          id: 'aud-pend-1',
          timestamp: isoAgo(4),
          actor: 'Duty Estates Engineer',
          action: 'PO Raised',
          note: 'Awaiting Estates Manager approval.',
        },
      ],
      createdAt: isoAgo(4),
      updatedAt: isoAgo(4),
    });
  }

  return records;
}

export function loadPurchaseOrders(
  companyId: string,
  seedContext?: {
    assets: AssetItem[];
    contractors: ContractorSupplier[];
    callouts: CalloutRecord[];
    reactiveJobs: ReactiveBreakdownJob[];
  }
): PurchaseOrderRecord[] {
  const cid = sanitizeCompanyId(companyId);
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(scopedStorageKey(PO_STORAGE_BASE, cid));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as PurchaseOrderRecord[];
        }
      }
    }
  } catch {
    // fall through to seed
  }

  if (seedContext) {
    const seeded = buildInitialPurchaseOrdersForCompany({
      companyId: cid,
      ...seedContext,
    });
    savePurchaseOrders(cid, seeded);
    return seeded;
  }
  return [];
}

export function savePurchaseOrders(companyId: string, orders: PurchaseOrderRecord[]): void {
  const cid = sanitizeCompanyId(companyId);
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(scopedStorageKey(PO_STORAGE_BASE, cid), JSON.stringify(orders.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

export function createPurchaseOrderRecord(input: CreatePurchaseOrderInput): PurchaseOrderRecord {
  const nowIso = new Date().toISOString();
  const cid = sanitizeCompanyId(input.companyId);
  const poNumber = generatePoNumber();
  const safeAmount = Math.max(0, Math.round(Number(input.amountGbp || 0) * 100) / 100);
  const items =
    input.lineItems && input.lineItems.length > 0
      ? input.lineItems
      : [
          {
            id: `li-${Date.now().toString(36)}`,
            description: input.title.trim(),
            quantity: 1,
            unitPrice: safeAmount,
          },
        ];

  return {
    id: `po-${cid}-${poNumber.toLowerCase()}-${Date.now().toString(36)}`,
    poNumber,
    companyId: cid,
    title: input.title.trim(),
    vendorId: input.vendorId,
    vendorName: input.vendorName.trim() || 'Approved Supplier',
    tradeCategory: input.tradeCategory.trim() || 'General Building Services',
    linkedWorkOrderRef: input.linkedWorkOrderRef?.trim() || undefined,
    linkedAssetId: input.linkedAssetId,
    linkedAssetCode: input.linkedAssetCode?.trim() || undefined,
    building: input.building.trim() || 'Main Site',
    location: input.location?.trim() || undefined,
    costCentre: input.costCentre.trim() || 'EST-REAC-402',
    amountGbp: safeAmount,
    status: 'awaiting_approval',
    urgency: input.urgency,
    requestedBy: input.requestedBy.trim() || 'Estates Team',
    expectedDeliveryDate: input.expectedDeliveryDate || undefined,
    lineItems: items,
    auditLog: [
      {
        id: `aud-${Date.now().toString(36)}`,
        timestamp: nowIso,
        actor: input.requestedBy.trim() || 'Estates Team',
        action: 'PO Raised',
        note: input.linkedWorkOrderRef
          ? `Raised against Work Order ${input.linkedWorkOrderRef}`
          : 'Submitted for approval.',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function transitionPurchaseOrderStatus(
  po: PurchaseOrderRecord,
  nextStatus: PurchaseOrderStatus,
  actorName: string,
  note?: string
): PurchaseOrderRecord {
  const nowIso = new Date().toISOString();
  const year = new Date().getFullYear();
  const actor = actorName.trim() || 'Estates Manager';

  const actionLabel: Record<PurchaseOrderStatus, string> = {
    awaiting_approval: 'Returned to Awaiting Approval',
    approved: 'PO Approved',
    goods_received: 'Goods Receipt Note (GRN) Recorded',
    invoiced_matched: 'Two-Way Invoice Matched',
    on_hold: 'Placed On Hold',
  };

  const nextGrn =
    nextStatus === 'goods_received' && !po.grnNumber
      ? `GRN-${year}-${String(1000 + Math.floor(Math.random() * 8999))}`
      : po.grnNumber;

  const nextInv =
    nextStatus === 'invoiced_matched' && !po.invoiceNumber
      ? `INV-${String(10000 + Math.floor(Math.random() * 89999))}`
      : po.invoiceNumber;

  return {
    ...po,
    status: nextStatus,
    approvedBy: nextStatus === 'approved' ? actor : po.approvedBy,
    approvedAt: nextStatus === 'approved' ? nowIso : po.approvedAt,
    grnNumber: nextGrn,
    grnReceivedAt: nextStatus === 'goods_received' ? nowIso : po.grnReceivedAt,
    invoiceNumber: nextInv,
    invoiceMatchedAt: nextStatus === 'invoiced_matched' ? nowIso : po.invoiceMatchedAt,
    auditLog: [
      ...po.auditLog,
      {
        id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: nowIso,
        actor,
        action: actionLabel[nextStatus],
        ...(note ? { note } : {}),
      },
    ],
    updatedAt: nowIso,
  };
}
