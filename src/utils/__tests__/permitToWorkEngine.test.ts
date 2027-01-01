import test from 'node:test';
import assert from 'node:assert/strict';
import type { ComplianceDocument, ContractorSupplier } from '../../types';
import {
  buildEmergencyMusterRollCsv,
  buildPermitVaultDocument,
  computeFireWatchState,
  computeVisitDurationMinutes,
  evaluateContractorComplianceGate,
  formatDurationHm,
  getBuildingAsbestosAdvisory,
  seedDemoPermitsAndVisits,
} from '../permitToWorkEngine';

const REF_NOW = new Date('2027-01-01T12:00:00Z');

const validContractor: ContractorSupplier = {
  id: 'con-gas-1',
  orgId: 'org-demo',
  companyName: 'Thermex Heating UK Ltd',
  tradeCategory: 'HVAC',
  accountNumber: 'ACC-101',
  status: 'Active',
  primaryContactName: 'Mark Davies',
  email: 'mark@thermex.co.uk',
  officePhone: '020 7946 0100',
  emergencyPhone: '07700 900100',
  insuranceExpiry: '2027-11-30',
};

const expiredPliContractor: ContractorSupplier = {
  ...validContractor,
  id: 'con-roof-1',
  companyName: 'Apex Roofers Ltd',
  tradeCategory: 'Building Fabric',
  insuranceExpiry: '2026-12-28',
};

const approvedRamsDoc: ComplianceDocument = {
  id: 'doc-rams-1',
  orgId: 'org-demo',
  title: 'Boiler Brazing RAMS 2027',
  category: 'rams',
  entityType: 'contractor',
  entityId: 'con-gas-1',
  contractorId: 'con-gas-1',
  contractorName: 'Thermex Heating UK Ltd',
  issuedDate: '2027-01-01',
  expiryDate: '2027-12-31',
  fileName: 'thermex_rams.pdf',
  contentType: 'application/pdf',
  fileSizeBytes: 24000,
  storagePath: 'tenants/org-demo/rams/thermex.pdf',
  downloadUrl: 'https://example.com/rams.pdf',
  uploadedBy: 'Sarah Jenkins',
  uploadedAt: '2027-01-01T08:00:00Z',
};

test('evaluateContractorComplianceGate passes valid PLI + RAMS + Asbestos Ack and blocks expired PLI or missing Ack', () => {
  const passed = evaluateContractorComplianceGate({
    contractor: validContractor,
    documents: [approvedRamsDoc],
    asbestosAcknowledged: true,
    requiresRams: true,
    referenceDate: REF_NOW,
  });
  assert.equal(passed.overallStatus, 'pass');
  assert.equal(passed.pli.status, 'pass');
  assert.equal(passed.rams.status, 'pass');
  assert.equal(passed.asbestos.status, 'pass');
  assert.equal(passed.blockedReasons.length, 0);

  const blockedExpiredPli = evaluateContractorComplianceGate({
    contractor: expiredPliContractor,
    documents: [],
    asbestosAcknowledged: true,
    requiresRams: false,
    referenceDate: REF_NOW,
  });
  assert.equal(blockedExpiredPli.overallStatus, 'blocked');
  assert.equal(blockedExpiredPli.pli.status, 'fail');
  assert.ok(blockedExpiredPli.blockedReasons.some((r) => /Public Liability Insurance expired/i.test(r)));

  const blockedNoAsbestosAck = evaluateContractorComplianceGate({
    contractor: validContractor,
    documents: [approvedRamsDoc],
    asbestosAcknowledged: false,
    requiresRams: true,
    referenceDate: REF_NOW,
  });
  assert.equal(blockedNoAsbestosAck.overallStatus, 'blocked');
  assert.equal(blockedNoAsbestosAck.asbestos.status, 'fail');
  assert.ok(blockedNoAsbestosAck.blockedReasons.some((r) => /Asbestos/i.test(r)));
});

test('computeFireWatchState tracks 60-minute Hot Works countdown and locks handback until timer completes', () => {
  const activeFireWatch = computeFireWatchState(
    {
      permitType: 'hot_works',
      status: 'fire_watch',
      fireWatchDurationMinutes: 60,
      fireWatchStartedAt: '2027-01-01T11:18:00Z',
      fireWatchEndsAt: '2027-01-01T12:18:00Z',
    },
    REF_NOW
  );
  assert.equal(activeFireWatch.isApplicable, true);
  assert.equal(activeFireWatch.isActive, true);
  assert.equal(activeFireWatch.isComplete, false);
  assert.equal(activeFireWatch.remainingFormatted, '18:00');
  assert.equal(activeFireWatch.canHandbackWithoutOverride, false);
  assert.equal(activeFireWatch.percentElapsed, 70);

  const completedFireWatch = computeFireWatchState(
    {
      permitType: 'hot_works',
      status: 'fire_watch',
      fireWatchDurationMinutes: 60,
      fireWatchStartedAt: '2027-01-01T10:55:00Z',
      fireWatchEndsAt: '2027-01-01T11:55:00Z',
    },
    REF_NOW
  );
  assert.equal(completedFireWatch.isComplete, true);
  assert.equal(completedFireWatch.remainingSeconds, 0);
  assert.equal(completedFireWatch.canHandbackWithoutOverride, true);

  const nonHotWorks = computeFireWatchState(
    { permitType: 'working_at_height', status: 'active' },
    REF_NOW
  );
  assert.equal(nonHotWorks.isApplicable, false);
  assert.equal(nonHotWorks.canHandbackWithoutOverride, true);
});

test('seedDemoPermitsAndVisits, buildPermitVaultDocument, Muster Roll CSV & Asbestos advisories work cleanly', () => {
  const seeded = seedDemoPermitsAndVisits({
    companyId: 'goodenough',
    contractors: [validContractor, expiredPliContractor],
    assets: [],
    referenceDate: REF_NOW,
  });

  assert.ok(seeded.permits.length >= 4);
  assert.ok(seeded.visits.length >= 5);
  assert.equal(seeded.visits.filter((v) => v.gateStatus === 'on_site').length, 4);
  assert.equal(seeded.visits.filter((v) => v.gateStatus === 'blocked').length, 1);

  const hotWorksPermit = seeded.permits.find((p) => p.permitType === 'hot_works');
  assert.ok(hotWorksPermit);
  const vaultDoc = buildPermitVaultDocument(hotWorksPermit, 'Sarah Jenkins');
  assert.equal(vaultDoc.category, 'permit_to_work');
  assert.equal(vaultDoc.certificateNumber, hotWorksPermit.permitNumber);
  assert.equal(vaultDoc.orgId, 'goodenough');

  const csv = buildEmergencyMusterRollCsv(seeded.visits, seeded.permits);
  assert.ok(csv.includes('Badge Code,Engineer Name'));
  assert.ok(csv.includes('VIS-041'));
  assert.ok(!csv.includes('VIS-040')); // Blocked contractor is NOT on site!

  const duration = computeVisitDurationMinutes('2027-01-01T09:14:00Z', '2027-01-01T12:00:00Z');
  assert.equal(duration, 166);
  assert.equal(formatDurationHm(duration), '2h 46m');

  const acm = getBuildingAsbestosAdvisory('London House', 'Basement Plant Room');
  assert.equal(acm.hasAcmRisk, true);
  assert.ok(acm.advisory.includes('CAR 2012'));
});
