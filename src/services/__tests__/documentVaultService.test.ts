import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildComplianceDocumentsCsv,
  buildDocumentStoragePath,
  formatFileSize,
  getDaysUntilExpiry,
  getDocumentExpiryStatus,
  getDocumentsForAsset,
  getDocumentsForContractor,
  getDocumentsForReactiveJob,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  sanitizeStorageFileName,
  summarizeDocumentCompliance,
  validateDocumentFile,
} from '../documentVaultService';
import { applyPpmCompletionToAsset } from '../../utils/ppmCompletion';
import type { AssetItem, ComplianceDocument } from '../../types';

test('validateDocumentFile accepts valid PDFs and images within limits', () => {
  assert.equal(
    validateDocumentFile({ name: 'cp15.pdf', type: 'application/pdf', size: 250_000 }).valid,
    true
  );
  assert.equal(
    validateDocumentFile({ name: 'boiler.jpg', type: 'image/jpeg', size: 1_200_000 }).valid,
    true
  );
  assert.equal(
    validateDocumentFile({ name: 'panel.png', type: 'image/png', size: 500_000 }).valid,
    true
  );
});

test('validateDocumentFile rejects unsupported MIME types, empty files, and oversized files', () => {
  const exe = validateDocumentFile({
    name: 'malware.exe',
    type: 'application/x-msdownload',
    size: 1024,
  });
  assert.equal(exe.valid, false);

  const empty = validateDocumentFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 });
  assert.equal(empty.valid, false);

  const hugePdf = validateDocumentFile({
    name: 'huge.pdf',
    type: 'application/pdf',
    size: MAX_PDF_BYTES + 1,
  });
  assert.equal(hugePdf.valid, false);

  const hugeImg = validateDocumentFile({
    name: 'huge.png',
    type: 'image/png',
    size: MAX_IMAGE_BYTES + 1,
  });
  assert.equal(hugeImg.valid, false);
});

test('buildDocumentStoragePath enforces tenant-isolated sanitized Storage paths', () => {
  const path = buildDocumentStoragePath({
    companyId: 'goodenough',
    entityType: 'asset',
    entityId: 'BLR-LH-01',
    docId: 'DOC-123',
    fileName: 'Gas Safe CP15 (Main Boiler) #1.pdf',
  });
  assert.equal(path, 'tenants/goodenough/asset/BLR-LH-01/DOC-123_Gas_Safe_CP15_Main_Boiler_1.pdf');
  assert.equal(sanitizeStorageFileName('   '), 'document.pdf');
});

test('expiry helpers classify expired, <=30d, 31-60d, valid, and no_expiry accurately', () => {
  const ref = new Date(Date.UTC(2026, 5, 15)); // 2026-06-15
  assert.equal(getDocumentExpiryStatus('2026-06-14', ref), 'expired');
  assert.equal(getDaysUntilExpiry('2026-06-14', ref), -1);

  assert.equal(getDocumentExpiryStatus('2026-07-05', ref), 'expiring_30d');
  assert.equal(getDaysUntilExpiry('2026-07-05', ref), 20);

  assert.equal(getDocumentExpiryStatus('2026-08-01', ref), 'expiring_60d');
  assert.equal(getDocumentExpiryStatus('2026-12-31', ref), 'valid');
  assert.equal(getDocumentExpiryStatus(undefined, ref), 'no_expiry');
  assert.equal(getDocumentExpiryStatus('invalid-date', ref), 'no_expiry');
});

test('summarizeDocumentCompliance and entity filters compute accurate counts', () => {
  const ref = new Date(Date.UTC(2026, 5, 15));
  const docs: ComplianceDocument[] = [
    {
      id: 'DOC-1',
      orgId: 'goodenough',
      entityType: 'asset',
      entityId: 'ASSET-1',
      assetId: 'ASSET-1',
      assetCode: 'BLR-01',
      building: 'London House',
      category: 'statutory_certificate',
      title: 'CP15 Gas Safety',
      expiryDate: '2026-06-01',
      outcome: 'Pass',
      storagePath: 'tenants/goodenough/asset/ASSET-1/DOC-1_cp15.pdf',
      downloadUrl: 'https://example.com/cp15.pdf',
      fileName: 'cp15.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 2048,
      uploadedBy: 'Compliance Lead',
      uploadedAt: '2026-06-01T10:00:00.000Z',
    },
    {
      id: 'DOC-2',
      orgId: 'goodenough',
      entityType: 'contractor',
      entityId: 'CON-1',
      contractorId: 'CON-1',
      contractorName: 'Aqua Legionella UK',
      category: 'insurance',
      title: 'Public Liability £10M',
      expiryDate: '2026-06-30',
      outcome: 'Advisory',
      storagePath: 'tenants/goodenough/contractor/CON-1/DOC-2_ins.pdf',
      downloadUrl: 'https://example.com/ins.pdf',
      fileName: 'ins.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 4096,
      uploadedBy: 'Admin',
      uploadedAt: '2026-06-02T10:00:00.000Z',
    },
    {
      id: 'DOC-3',
      orgId: 'goodenough',
      entityType: 'reactive_job',
      entityId: 'BRK-99',
      category: 'fault_photo',
      title: 'Leaking valve photo',
      outcome: 'N/A',
      storagePath: 'tenants/goodenough/reactive_job/BRK-99/DOC-3_photo.jpg',
      downloadUrl: 'https://example.com/photo.jpg',
      fileName: 'photo.jpg',
      contentType: 'image/jpeg',
      fileSizeBytes: 51200,
      uploadedBy: 'Field Engineer',
      uploadedAt: '2026-06-03T10:00:00.000Z',
    },
  ];

  const summary = summarizeDocumentCompliance(docs, ref);
  assert.equal(summary.total, 3);
  assert.equal(summary.statutoryCount, 1);
  assert.equal(summary.expiredCount, 1);
  assert.equal(summary.expiring30Count, 1);
  assert.equal(summary.advisoryOutcomeCount, 1);

  assert.equal(getDocumentsForAsset(docs, 'ASSET-1').length, 1);
  assert.equal(getDocumentsForContractor(docs, 'CON-1').length, 1);
  assert.equal(getDocumentsForReactiveJob(docs, 'BRK-99').length, 1);

  const csv = buildComplianceDocumentsCsv(docs, ref);
  assert.match(csv, /^Document ID,Title,Category/);
  assert.match(csv, /CP15 Gas Safety/);
  assert.match(csv, /expired/);
  assert.equal(formatFileSize(2048), '2.0 KB');
});

test('applyPpmCompletionToAsset persists linked documentIds and certificateSummary on MaintenanceLogEntry', () => {
  const asset: AssetItem = {
    id: 'ASSET-BLR-1',
    assetCode: 'BLR-01',
    assetDescription: 'Main Commercial Gas Boiler',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'Heating & Boilers',
    assetStatus: 'Active',
    assetGroup: 'Physical Asset',
    isVirtualParent: false,
    assetQuantity: 1,
    sfg20Tier: 'Statutory',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Annual',
    nextDueDate: '2026-06-01',
  };

  const updated = applyPpmCompletionToAsset(
    asset,
    {
      completedDate: '2026-06-15',
      scheduleMode: 'from_completion',
      performedBy: 'Gas Specialist Ltd',
      workOrderNumber: 'WO-2026-501',
      conditionFound: 'Satisfactory',
      notes: 'Annual CP15 inspection passed.',
      documentIds: ['DOC-CP15-001'],
      certificateSummary: 'Commercial Gas Safety Certificate (CP15-991) · Pass',
    },
    '2026-06-15T12:00:00.000Z'
  );

  assert.equal(updated.lastCompletedDate, '2026-06-15');
  assert.equal(updated.nextDueDate, '2027-06-15');
  assert.equal(updated.maintenanceLogs?.[0]?.documentIds?.[0], 'DOC-CP15-001');
  assert.equal(
    updated.maintenanceLogs?.[0]?.certificateSummary,
    'Commercial Gas Safety Certificate (CP15-991) · Pass'
  );
});
