export type PurchaseOrderStatus =
  | 'awaiting_approval'
  | 'approved'
  | 'goods_received'
  | 'invoiced_matched'
  | 'on_hold';

export interface PurchaseOrderLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface PurchaseOrderAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export interface PurchaseOrderRecord {
  id: string;
  poNumber: string; // e.g. PO-2026-4108
  companyId: string;
  title: string;
  vendorId?: string;
  vendorName: string;
  tradeCategory: string;
  linkedWorkOrderRef?: string; // BRK-xxxx or CAL-xxxx
  linkedAssetId?: string;
  linkedAssetCode?: string;
  building: string;
  location?: string;
  sfg20Tier?: 'Statutory' | 'Mandatory' | 'Discretionary';
  costCentre: string;
  amountGbp: number;
  status: PurchaseOrderStatus;
  urgency: 'Emergency' | 'Urgent' | 'Routine';
  requestedBy: string;
  approvedBy?: string;
  approvedAt?: string;
  grnNumber?: string;
  grnReceivedAt?: string;
  invoiceNumber?: string;
  invoiceMatchedAt?: string;
  expectedDeliveryDate?: string;
  lineItems: PurchaseOrderLineItem[];
  auditLog: PurchaseOrderAuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CreatePurchaseOrderInput {
  companyId: string;
  title: string;
  vendorId?: string;
  vendorName: string;
  tradeCategory: string;
  linkedWorkOrderRef?: string;
  linkedAssetId?: string;
  linkedAssetCode?: string;
  building: string;
  location?: string;
  costCentre: string;
  amountGbp: number;
  urgency: 'Emergency' | 'Urgent' | 'Routine';
  requestedBy: string;
  expectedDeliveryDate?: string;
  lineItems?: PurchaseOrderLineItem[];
}
