import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorPortalSubmission,
  ContractorSupplier,
  InventorySkuItem,
  PurchaseOrderRecord,
  TenantNotificationRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import type { RbacActorContext } from '../rbac';
import {
  buildActionInboxSummary,
  filterActionInboxItems,
  filterMorningTriageItems,
} from '../actionInboxEngine';

const REF_DATE = new Date('2026-06-15T09:00:00.000Z');

const sampleAsset: AssetItem = {
  id: 'ast-1',
  orgId: 'goodenough',
  assetCode: 'BLR-01',
  assetDescription: 'Main LTHW Boiler 1',
  building: 'London House',
  location: 'Plant Room',
  assetSystem: 'HVAC & Heating',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Statutory',
  bsriaRisk: 'Critical',
  ppmFrequency: 'Annual',
  nextDueDate: '2026-06-10',
  assignedTo: 'Thames Thermal Ltd',
};

const sampleRegime: AssetPpmRegime = {
  id: 'reg-1',
  orgId: 'goodenough',
  assetId: 'ast-1',
  regimeName: 'Annual Gas Safety CP12',
  sfg20Tier: 'Statutory',
  frequency: 'Annual',
  anchorMode: 'fixed_schedule',
  nextDueDate: '2026-06-10',
  assignedTo: 'Thames Thermal Ltd',
  requiresCertificate: true,
  estimatedHours: 2,
  active: true,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const sampleFault: ReactiveBreakdownJob = {
  id: 'brk-1',
  referenceNumber: 'BRK-3108',
  tenantId: 'goodenough',
  tenantSlug: 'jam-college',
  source: 'qr_portal',
  site: 'London House',
  location: 'Plant Room',
  category: 'HVAC',
  urgency: 'Emergency',
  description: 'LTHW pressure drop on primary loop',
  status: 'reported',
  isPaused: false,
  accumulatedWorkSeconds: 0,
  notes: [],
  createdAt: '2026-06-15T08:00:00.000Z',
  updatedAt: '2026-06-15T08:00:00.000Z',
};

const samplePo: PurchaseOrderRecord = {
  id: 'po-1',
  orgId: 'goodenough',
  poNumber: 'PO-2026-0041',
  title: 'Boiler Relief Valve Replacement',
  status: 'pending_approval',
  sourceType: 'callout',
  contractorName: 'Thames Thermal Ltd',
  building: 'London House',
  lineItems: [],
  netAmount: 1183.33,
  vatAmount: 236.67,
  grossAmount: 1420,
  requestedBy: 'Alex Manager',
  requestedAt: '2026-06-15T07:30:00.000Z',
  updatedAt: '2026-06-15T07:30:00.000Z',
};

const sampleSubmission: ContractorPortalSubmission = {
  id: 'sub-1',
  token: 'c_1234567890abcdef',
  orgId: 'goodenough',
  scopeType: 'callout',
  submissionType: 'quote',
  contractorName: 'Thames Thermal Ltd',
  submittedByName: 'Gary Watts',
  submittedAt: '2026-06-15T08:15:00.000Z',
  building: 'London House',
  quotedGrossAmount: 1180,
  reviewStatus: 'pending_review',
  updatedAt: '2026-06-15T08:15:00.000Z',
};

const sampleContractor = {
  id: 'con-1',
  companyName: 'Apex Mechanical Ltd',
  tradeCategory: 'HVAC & Mechanical',
  accountNumber: 'ACC-10',
  primaryContactName: 'Sam',
  email: 'sam@apex.co.uk',
  officePhone: '020 7946 0100',
  emergencyPhone: '020 7946 0999',
  status: 'Active',
  insuranceExpiry: '2026-06-24',
} as unknown as ContractorSupplier;

const sampleSku: InventorySkuItem = {
  id: 'sku-1',
  orgId: 'goodenough',
  skuCode: 'BELT-A42',
  name: 'AHU Drive V-Belt',
  category: 'HVAC',
  unit: 'each',
  unitCostGbp: 18.5,
  quantityOnHand: 2,
  reorderLevel: 4,
  updatedAt: '2026-06-15T06:00:00.000Z',
};

const sampleNotif: TenantNotificationRecord = {
  id: 'ntf-1',
  orgId: 'goodenough',
  eventType: 'low_stock_alert',
  severity: 'warning',
  title: 'Low Stock: BELT-A42',
  message: 'BELT-A42 dropped to 2 each',
  read: false,
  createdAt: '2026-06-15T08:30:00.000Z',
};

const sampleDoc: ComplianceDocument = {
  id: 'doc-1',
  orgId: 'goodenough',
  entityType: 'asset',
  entityId: 'ast-1',
  assetId: 'ast-1',
  assetCode: 'BLR-01',
  building: 'London House',
  category: 'statutory_certificate',
  title: 'CP12 Gas Safety Certificate',
  expiryDate: '2026-06-20',
  storagePath: 'tenants/goodenough/asset/ast-1/cp12.pdf',
  downloadUrl: 'https://example.test/cp12.pdf',
  fileName: 'cp12.pdf',
  contentType: 'application/pdf',
  fileSizeBytes: 12000,
  uploadedBy: 'Admin',
  uploadedAt: '2025-06-20T09:00:00.000Z',
};

test('buildActionInboxSummary aggregates and prioritises all admin action items cleanly', () => {
  const summary = buildActionInboxSummary({
    assets: [sampleAsset],
    ppmRegimes: [sampleRegime],
    reactiveJobs: [sampleFault],
    purchaseOrders: [samplePo],
    contractorSubmissions: [sampleSubmission],
    contractors: [sampleContractor],
    documents: [sampleDoc],
    inventorySkus: [sampleSku],
    notifications: [sampleNotif],
    referenceDate: REF_DATE,
  });

  assert.equal(summary.counts.faults, 1);
  assert.equal(summary.counts.ppms, 1);
  assert.equal(summary.counts.approvals, 2); // PO + Contractor upload
  assert.equal(summary.counts.compliance, 2); // Insurance + Cert
  assert.equal(summary.counts.unreadNotifications, 1);
  assert.equal(summary.triageItems.length, 6);
  // Highest priority item must be the unassigned Emergency fault
  assert.equal(summary.triageItems[0].kind, 'unassigned_fault');
  assert.equal(summary.triageItems[1].kind, 'overdue_ppm');
  // Badge counts pending PO + submission + low stock + critical fault + unread notif = 5
  assert.equal(summary.badgeCount, 5);

  assert.equal(filterMorningTriageItems(summary.triageItems, 'approvals').length, 2);
  assert.equal(filterActionInboxItems(summary.items, 'approvals').length, 2);
  assert.equal(filterActionInboxItems(summary.items, 'notifications').length, 1);
});

test('buildActionInboxSummary enforces RBAC isolation for standard_user and engineer roles', () => {
  const standardActor: RbacActorContext = {
    uid: 'u-std',
    displayName: 'Standard Staff',
    baseRole: 'standard_user',
    rawRole: 'standard',
    isSuperAdmin: false,
    isDemoMode: false,
    allowEngineerSelfAssign: false,
    canApprovePOs: false,
    canManageCompliance: false,
    isReadOnlyClientApprover: false,
    tradeTags: [],
    siteIds: [],
  };
  const stdSummary = buildActionInboxSummary({
    assets: [sampleAsset],
    ppmRegimes: [sampleRegime],
    reactiveJobs: [sampleFault],
    purchaseOrders: [samplePo],
    contractorSubmissions: [sampleSubmission],
    contractors: [sampleContractor],
    documents: [sampleDoc],
    inventorySkus: [sampleSku],
    notifications: [sampleNotif],
    rbacActor: standardActor,
    referenceDate: REF_DATE,
  });
  assert.equal(stdSummary.items.length, 0);
  assert.equal(stdSummary.badgeCount, 0);

  const engineerActor: RbacActorContext = {
    uid: 'u-eng',
    memberId: 'eng-1',
    username: 'sam.eng',
    displayName: 'Sam Engineer',
    baseRole: 'engineer',
    rawRole: 'engineer',
    isSuperAdmin: false,
    isDemoMode: false,
    allowEngineerSelfAssign: false,
    canApprovePOs: false,
    canManageCompliance: false,
    isReadOnlyClientApprover: false,
    tradeTags: ['HVAC'],
    siteIds: [],
  };
  const engSummary = buildActionInboxSummary({
    assets: [sampleAsset],
    ppmRegimes: [sampleRegime],
    reactiveJobs: [sampleFault],
    purchaseOrders: [samplePo],
    contractorSubmissions: [sampleSubmission],
    contractors: [sampleContractor],
    documents: [sampleDoc],
    inventorySkus: [sampleSku],
    notifications: [sampleNotif],
    rbacActor: engineerActor,
    referenceDate: REF_DATE,
  });
  // Engineers must NOT see PO approvals, contractor uploads, insurance renewals, or low-stock commercial alerts
  assert.equal(engSummary.counts.approvals, 0);
  assert.equal(engSummary.counts.compliance, 0);
  assert.equal(engSummary.counts.ppms, 1);
});

test('buildActionInboxSummary filters accurately by selectedBuilding', () => {
  const otherSiteSummary = buildActionInboxSummary({
    assets: [sampleAsset],
    ppmRegimes: [sampleRegime],
    reactiveJobs: [sampleFault],
    purchaseOrders: [samplePo],
    contractorSubmissions: [sampleSubmission],
    contractors: [sampleContractor],
    documents: [sampleDoc],
    inventorySkus: [sampleSku],
    notifications: [],
    selectedBuilding: 'Mecklenburgh Square',
    referenceDate: REF_DATE,
  });
  assert.equal(otherSiteSummary.triageItems.length, 0);
});
