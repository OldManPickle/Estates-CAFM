import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { computeBuildingHealthSummaries } from '../../components/home/BuildingHealthGrid';
import {
  filterCommandPaletteItems,
  type CommandPaletteItem,
} from '../../components/shared/CommandPaletteModal';
import { getSystemVisualMeta } from '../../utils/visualSystemIcons';

function makeAsset(overrides: Partial<AssetItem> = {}): AssetItem {
  return {
    id: 'a-1',
    assetCode: 'BLR-01',
    assetDescription: 'Main Condensing Gas Boiler',
    building: 'London House',
    location: 'Basement Plant Room',
    assetSystem: 'Heating & Boilers',
    assetStatus: 'Active',
    assetGroup: 'Physical Asset',
    isVirtualParent: false,
    assetQuantity: 1,
    sfg20Tier: 'Statutory',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    nextDueDate: '2026-08-01',
    ...overrides,
  };
}

test('computeBuildingHealthSummaries aggregates compliance, overdue PPMs, open jobs, expiring certs, and active regimes per building', () => {
  const assets: AssetItem[] = [
    makeAsset({ id: 'a-1', building: 'London House', nextDueDate: '2026-05-01' }), // overdue
    makeAsset({ id: 'a-2', building: 'London House', nextDueDate: '2026-09-01' }), // on time
    makeAsset({ id: 'a-3', building: 'William Goodenough House', nextDueDate: '2026-10-01' }), // on time
    makeAsset({ id: 'a-parent', building: 'London House', isVirtualParent: true }), // excluded
  ];

  const callouts: CalloutRecord[] = [
    {
      id: 'c-1',
      referenceNumber: 'CAL-001',
      calloutDateTime: '2026-06-01T08:00:00Z',
      contractorId: 'con-1',
      contractorName: 'BoilerCare UK',
      building: 'London House',
      assetId: 'a-1',
      assetCode: 'BLR-01',
      assetDescription: 'Main Condensing Gas Boiler',
      defectDescription: 'Burner lockout fault',
      priority: 'Urgent',
      contractorAttended: false,
      isResolved: false,
      status: 'active',
      loggedBy: 'Estates Admin',
      updatedBy: 'Estates Admin',
      updatedAt: '2026-06-01T08:00:00Z',
    },
    {
      id: 'c-closed',
      referenceNumber: 'CAL-002',
      calloutDateTime: '2026-05-10T08:00:00Z',
      contractorId: 'con-1',
      contractorName: 'BoilerCare UK',
      building: 'London House',
      assetId: 'a-1',
      assetCode: 'BLR-01',
      assetDescription: 'Main Condensing Gas Boiler',
      defectDescription: 'Resolved issue',
      priority: 'Routine',
      contractorAttended: true,
      isResolved: true,
      status: 'closed',
      loggedBy: 'Estates Admin',
      updatedBy: 'Estates Admin',
      updatedAt: '2026-05-10T10:00:00Z',
    },
  ];

  const reactiveJobs: ReactiveBreakdownJob[] = [
    // Mirrored callout job should not be double-counted
    {
      id: 'callout-c-1',
      referenceNumber: 'CAL-001',
      tenantId: 'goodenough',
      tenantSlug: 'goodenough',
      source: 'manual',
      site: 'London House',
      location: 'Basement Plant Room',
      assetId: 'a-1',
      category: 'HVAC',
      description: 'Mirrored callout',
      status: 'ongoing',
      urgency: 'Urgent',
      isPaused: false,
      notes: [],
      createdAt: '2026-06-01T08:00:00Z',
      updatedAt: '2026-06-01T08:00:00Z',
      accumulatedWorkSeconds: 0,
    },
    {
      id: 'rj-2',
      referenceNumber: 'RJ-002',
      tenantId: 'goodenough',
      tenantSlug: 'goodenough',
      source: 'manual',
      site: 'William Goodenough House',
      location: 'Room 204',
      assetId: 'a-3',
      category: 'Plumbing',
      description: 'Radiator TRV stuck',
      status: 'reported',
      urgency: 'Routine',
      isPaused: false,
      notes: [],
      createdAt: '2026-06-02T08:00:00Z',
      updatedAt: '2026-06-02T08:00:00Z',
      accumulatedWorkSeconds: 0,
    },
  ];

  const documents: ComplianceDocument[] = [
    {
      id: 'doc-1',
      orgId: 'goodenough',
      entityType: 'asset',
      entityId: 'a-1',
      assetId: 'a-1',
      building: 'London House',
      category: 'statutory_certificate',
      title: 'CP15 Gas Safety Certificate',
      expiryDate: '2025-12-01', // expired
      storagePath: 'tenants/goodenough/asset/a-1/cp15.pdf',
      downloadUrl: '',
      fileName: 'cp15.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 12000,
      uploadedBy: 'Tester',
      uploadedAt: '2025-01-01T00:00:00Z',
    },
  ];

  const ppmRegimes: AssetPpmRegime[] = [
    {
      id: 'reg-1',
      orgId: 'goodenough',
      assetId: 'a-1',
      regimeName: 'Monthly Safety Check',
      sfg20Tier: 'Statutory',
      frequency: 'Monthly',
      anchorMode: 'from_completion',
      nextDueDate: '2026-06-20',
      assignedTo: 'In-House Estates',
      requiresCertificate: false,
      estimatedHours: 0.5,
      active: true,
      updatedAt: '2026-06-01T00:00:00Z',
    },
    {
      id: 'reg-2',
      orgId: 'goodenough',
      assetId: 'a-1',
      regimeName: 'Paused Regime',
      sfg20Tier: 'Mandatory',
      frequency: 'Annual',
      anchorMode: 'from_completion',
      nextDueDate: '2026-12-01',
      assignedTo: 'BoilerCare UK',
      requiresCertificate: true,
      estimatedHours: 2,
      active: false,
      updatedAt: '2026-06-01T00:00:00Z',
    },
  ];

  const summaries = computeBuildingHealthSummaries({
    assets,
    callouts,
    reactiveJobs,
    documents,
    ppmRegimes,
    todayIso: '2026-06-15',
  });

  assert.equal(summaries.length, 2);
  // London House should sort first because it has an overdue PPM
  const london = summaries[0];
  assert.equal(london.building, 'London House');
  assert.equal(london.assetCount, 2);
  assert.equal(london.overdueCount, 1);
  assert.equal(london.compliancePct, 50);
  assert.equal(london.openJobsCount, 1);
  assert.equal(london.certAttentionCount, 1);
  assert.equal(london.activeRegimeCount, 1);

  const wgh = summaries[1];
  assert.equal(wgh.building, 'William Goodenough House');
  assert.equal(wgh.compliancePct, 100);
  assert.equal(wgh.openJobsCount, 1);
});

test('filterCommandPaletteItems matches multi-token queries across titles, subtitles, and keywords', () => {
  const noop = () => {};
  const items: CommandPaletteItem[] = [
    {
      id: '1',
      group: 'Plant Assets',
      title: 'BLR-01 — Main Condensing Gas Boiler',
      subtitle: 'London House · Heating & Boilers',
      badge: 'Overdue',
      keywords: 'cp15 combustion gas',
      onSelect: noop,
    },
    {
      id: '2',
      group: 'Certificate Vault',
      title: 'BS 5839-1 Fire Alarm Servicing Certificate',
      subtitle: 'FIR-01 · London House',
      badge: 'Expired',
      keywords: 'bafe fire',
      onSelect: noop,
    },
  ];

  assert.equal(filterCommandPaletteItems(items, '').length, 2);
  assert.equal(filterCommandPaletteItems(items, 'london cp15').length, 1);
  assert.equal(filterCommandPaletteItems(items, 'london cp15')[0].id, '1');
  assert.equal(filterCommandPaletteItems(items, 'bafe expired')[0].id, '2');
  assert.equal(filterCommandPaletteItems(items, 'nonexistent-xyz').length, 0);
});

test('getSystemVisualMeta maps UK building systems to distinct visual categories', () => {
  assert.equal(getSystemVisualMeta('Fire Detection & Alarm').shortCategory, 'Fire & Life Safety');
  assert.equal(getSystemVisualMeta('Domestic Water & L8 Legionella').shortCategory, 'Water & L8');
  assert.equal(getSystemVisualMeta('Heating & Boilers', 'Commercial Gas Boiler').shortCategory, 'Heating & Boilers');
  assert.equal(getSystemVisualMeta('Passenger Lifts (LOLER)').shortCategory, 'Lifts & LOLER');
  assert.equal(getSystemVisualMeta('LV Electrical Switchgear').shortCategory, 'Electrical');
});
