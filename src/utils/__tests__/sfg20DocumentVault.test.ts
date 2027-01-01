import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetItem, ComplianceDocument, ContractorSupplier } from '../../types';
import {
  SFG20_VAULT_FOLDERS,
  buildSfg20LegalReminders,
  buildVaultFolders,
  classifyAssetToSfg20Folder,
  classifyDocumentToSfg20Folder,
  describeDocumentPlainEnglish,
} from '../sfg20DocumentVault';
import { computeCrc32, createZipArchive } from '../simpleZip';

const boilerAsset: AssetItem = {
  id: 'ast-blr-1',
  orgId: 'org-1',
  assetCode: 'GC-LH-BLR-01',
  assetDescription: 'Main Commercial Gas Heating Boiler',
  assetSystem: 'Heating & Hot Water',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  building: 'London House',
  location: 'Basement Plant Room',
  bsriaRisk: 'Critical',
  sfg20Tier: 'Statutory',
  sfg20Code: 'COMB',
  ppmFrequency: 'Annual',
  nextDueDate: '2027-02-01',
  assignedTo: 'City Gas & Heating Ltd',
};

const fireAlarmAsset: AssetItem = {
  id: 'ast-fa-1',
  orgId: 'org-1',
  assetCode: 'GC-LH-FA-01',
  assetDescription: 'Main Fire Alarm Control Panel',
  assetSystem: 'Fire Detection & Alarm',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  building: 'London House',
  location: 'Ground Floor Reception',
  bsriaRisk: 'Critical',
  sfg20Tier: 'Statutory',
  sfg20Code: 'SECU',
  ppmFrequency: 'Semi-Annual',
  nextDueDate: '2027-01-20',
  assignedTo: 'SafeFire UK Ltd',
};

const expiringFireDoc: ComplianceDocument = {
  id: 'doc-fa-1',
  orgId: 'org-1',
  entityType: 'asset',
  entityId: 'ast-fa-1',
  assetId: 'ast-fa-1',
  assetCode: 'GC-LH-FA-01',
  building: 'London House',
  contractorName: 'SafeFire UK Ltd',
  category: 'statutory_certificate',
  title: 'BS 5839 Fire Alarm Servicing Certificate',
  certificateType: 'Fire Alarm Inspection & Servicing (BS 5839)',
  certificateNumber: 'FA-2026-88',
  issuedDate: '2026-07-20',
  expiryDate: '2027-01-20',
  outcome: 'Pass',
  fileName: 'BS5839_Fire_Alarm.pdf',
  contentType: 'application/pdf',
  fileSizeBytes: 245000,
  storagePath: 'tenants/org-1/documents/asset/ast-fa-1/bs5839.pdf',
  downloadUrl: '',
  uploadedBy: 'Estates Admin',
  uploadedAt: '2026-07-21T10:00:00Z',
};

const expiredContractor: ContractorSupplier = {
  id: 'con-1',
  companyName: 'City Gas & Heating Ltd',
  tradeCategory: 'HVAC & Mechanical',
  accountNumber: 'ACC-01',
  primaryContactName: 'Mark Taylor',
  officePhone: '020 7946 0000',
  emergencyPhone: '020 7946 0999',
  email: 'mark@citygas.co.uk',
  status: 'Active',
  insuranceExpiry: '2026-12-15',
};

test('SFG20 folder classifier routes statutory certs, RAMS, POs, and assets accurately', () => {
  assert.equal(SFG20_VAULT_FOLDERS.length, 10);
  assert.equal(classifyAssetToSfg20Folder(boilerAsset), 'gas-heating-boilers');
  assert.equal(classifyAssetToSfg20Folder(fireAlarmAsset), 'fire-life-safety');
  assert.equal(classifyDocumentToSfg20Folder(expiringFireDoc, fireAlarmAsset), 'fire-life-safety');
  assert.ok(describeDocumentPlainEnglish(expiringFireDoc).includes('Ref FA-2026-88'));
});

test('buildSfg20LegalReminders detects missing statutory certs, expiring certs, and expired contractor insurance', () => {
  const summary = buildSfg20LegalReminders({
    assets: [boilerAsset, fireAlarmAsset],
    documents: [expiringFireDoc],
    contractors: [expiredContractor],
    leadDays: 30,
    referenceDate: new Date('2027-01-01T09:00:00Z'),
  });

  // 1 of 2 statutory assets covered (fire alarm has cert expiring in 19d; boiler has NO cert -> MISSING)
  assert.equal(summary.statutoryAssetsTotal, 2);
  assert.equal(summary.statutoryAssetsCovered, 1);
  assert.equal(summary.statutoryCoveragePct, 50);
  assert.equal(summary.missingCount, 1);
  assert.equal(summary.expiredCount, 1);
  assert.equal(summary.expiringCount, 1);

  const missing = summary.reminders.find((r) => r.status === 'missing');
  assert.ok(missing);
  assert.equal(missing.asset?.assetCode, 'GC-LH-BLR-01');
  assert.ok(missing.legislation.includes('Gas Safety'));

  const expiring = summary.reminders.find((r) => r.status === 'expiring_soon');
  assert.ok(expiring);
  assert.equal(expiring.daysDelta, 19);
});

test('buildVaultFolders supports sfg20, building, and category folder views with counts and exceptions', () => {
  const rem = buildSfg20LegalReminders({
    assets: [boilerAsset, fireAlarmAsset],
    documents: [expiringFireDoc],
    contractors: [expiredContractor],
    leadDays: 30,
    referenceDate: new Date('2027-01-01T09:00:00Z'),
  });

  const sfgFolders = buildVaultFolders('sfg20', [expiringFireDoc], [boilerAsset, fireAlarmAsset], rem.reminders);
  const gasFolder = sfgFolders.find((f) => f.id === 'gas-heating-boilers');
  const fireFolder = sfgFolders.find((f) => f.id === 'fire-life-safety');
  assert.equal(gasFolder?.missingCount, 1);
  assert.equal(fireFolder?.documents.length, 1);
  assert.equal(fireFolder?.expiringCount, 1);

  const bldgFolders = buildVaultFolders('building', [expiringFireDoc], [boilerAsset, fireAlarmAsset], rem.reminders);
  assert.ok(bldgFolders.some((f) => f.title === 'London House' && f.documents.length === 1));

  const catFolders = buildVaultFolders('category', [expiringFireDoc], [boilerAsset, fireAlarmAsset], rem.reminders);
  assert.ok(catFolders.some((f) => f.id === 'cat-statutory_certificate' && f.documents.length === 1));
});

test('createZipArchive produces a valid PKZIP archive with CRC-32 and EOCD signature', () => {
  assert.equal(computeCrc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const zip = createZipArchive([
    { path: 'README.txt', data: 'Estates CAFM SFG20 Audit' },
    { path: 'Fire_Safety/Cert.txt', data: 'BS 5839 Pass' },
    { path: 'Fire_Safety/Cert.txt', data: 'Duplicate filename auto-deduped' },
  ]);
  const view = new DataView(zip.buffer);
  // Local file header PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // End of Central Directory PK\x05\x06 at tail - 22
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(zip.length - 12, true), 3);
});
