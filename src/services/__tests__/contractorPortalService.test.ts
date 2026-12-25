import test from 'node:test';
import assert from 'node:assert/strict';
import type { ContractorMagicLink, ContractorPortalSubmission } from '../../types';
import {
  buildComplianceDocumentFromSubmission,
  buildContractorEmailDraft,
  buildContractorPortalUrl,
  createExpiryIso,
  generateContractorMagicToken,
  getContractorLinkEffectiveStatus,
  getDefaultAllowedSubmissions,
  isValidContractorTokenFormat,
  parseContractorPortalRouteFromLocation,
} from '../contractorPortalService';

function makeMagicLink(overrides: Partial<ContractorMagicLink> = {}): ContractorMagicLink {
  return {
    token: 'c_AbCdEfGh1234567890IjKlMn',
    orgId: 'goodenough',
    companyName: 'JAM College',
    scopeType: 'purchase_order',
    title: 'PO-2026-0004 · Annual BS 5839-1 Fire Panel Service',
    contractorId: 'CON-FIRE-01',
    contractorName: 'Chubb Fire & Security Ltd',
    contractorEmail: 'service@chubbfire.example.co.uk',
    purchaseOrderId: 'PO-DEMO-0004',
    poNumber: 'PO-2026-0004',
    poGrossAmount: 576,
    assetId: 'ASSET-FIRE-01',
    assetCode: 'FA-MAIN-01',
    assetDescription: 'Addressable Fire Alarm Control Panel',
    building: 'London House',
    location: 'Main Reception',
    instructions: 'Sign in at Porters Lodge before testing.',
    allowedSubmissions: ['attendance_eta', 'quote', 'certificate', 'invoice'],
    status: 'active',
    expiresAt: '2027-01-15T12:00:00.000Z',
    createdBy: 'Estates Manager',
    createdAt: '2026-12-20T09:00:00.000Z',
    updatedAt: '2026-12-20T09:00:00.000Z',
    ...overrides,
  };
}

function makeSubmission(
  overrides: Partial<ContractorPortalSubmission> = {}
): ContractorPortalSubmission {
  return {
    id: 'SUB-001',
    token: 'c_AbCdEfGh1234567890IjKlMn',
    orgId: 'goodenough',
    scopeType: 'purchase_order',
    contractorId: 'CON-FIRE-01',
    contractorName: 'Chubb Fire & Security Ltd',
    purchaseOrderId: 'PO-DEMO-0004',
    poNumber: 'PO-2026-0004',
    assetId: 'ASSET-FIRE-01',
    assetCode: 'FA-MAIN-01',
    building: 'London House',
    submissionType: 'certificate',
    submittedByName: 'Gareth Evans (Lead Fire Engineer)',
    submittedByEmail: 'g.evans@chubbfire.example.co.uk',
    submittedAt: '2026-12-24T11:30:00.000Z',
    documentCategory: 'statutory_certificate',
    certificateType: 'BS 5839-1 Fire Alarm Inspection Certificate',
    certificateNumber: 'BAFE-2026-9914',
    issuedDate: '2026-12-24',
    expiryDate: '2027-12-24',
    outcome: 'Pass',
    fileName: 'BS5839-Fire-Panel-Cert-2026.pdf',
    contentType: 'application/pdf',
    fileSizeBytes: 245120,
    storagePath: 'contractor_portal/goodenough/c_AbCdEfGh1234567890IjKlMn/BS5839-Fire-Panel-Cert-2026.pdf',
    downloadUrl: 'https://storage.googleapis.com/demo/BS5839-Fire-Panel-Cert-2026.pdf',
    notes: 'All 4 loops tested clear with standby batteries healthy.',
    reviewStatus: 'pending_review',
    updatedAt: '2026-12-24T11:30:00.000Z',
    ...overrides,
  };
}

test('generateContractorMagicToken produces unique, regex-compliant tokens', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const token = generateContractorMagicToken();
    assert.equal(isValidContractorTokenFormat(token), true, `Token should match format: ${token}`);
    assert.equal(token.startsWith('c_'), true);
    assert.equal(token.length, 26);
    assert.equal(seen.has(token), false, 'Generated tokens must be unique');
    seen.add(token);
  }

  assert.equal(isValidContractorTokenFormat('short'), false);
  assert.equal(isValidContractorTokenFormat('c_tooShort123'), false);
  assert.equal(isValidContractorTokenFormat('x_AbCdEfGh1234567890IjKlMn'), false);
  assert.equal(isValidContractorTokenFormat('c_invalid/slash/1234567890'), false);
});

test('getDefaultAllowedSubmissions restricts compliance renewals to certificates only', () => {
  assert.deepEqual(getDefaultAllowedSubmissions('compliance_renewal'), ['certificate']);
  assert.deepEqual(getDefaultAllowedSubmissions('purchase_order'), [
    'attendance_eta',
    'quote',
    'certificate',
    'invoice',
  ]);
  assert.deepEqual(getDefaultAllowedSubmissions('callout'), [
    'attendance_eta',
    'quote',
    'certificate',
    'invoice',
  ]);
});

test('buildContractorPortalUrl and parseContractorPortalRouteFromLocation support query and path routes', () => {
  const token = 'c_DemoTokenValid1234567890';
  const url = buildContractorPortalUrl(token, 'https://estatescafm.com/');
  assert.equal(url, 'https://estatescafm.com/?contractor=c_DemoTokenValid1234567890');

  assert.deepEqual(
    parseContractorPortalRouteFromLocation({
      pathname: '/',
      search: `?contractor=${token}`,
    }),
    { token }
  );

  assert.deepEqual(
    parseContractorPortalRouteFromLocation({
      pathname: `/contractor/${token}/`,
      search: '',
    }),
    { token }
  );

  // Invalid or missing tokens must return null
  assert.equal(
    parseContractorPortalRouteFromLocation({
      pathname: '/',
      search: '?contractor=bad_token',
    }),
    null
  );
  assert.equal(
    parseContractorPortalRouteFromLocation({
      pathname: '/contractor/not-valid',
      search: '',
    }),
    null
  );
});

test('getContractorLinkEffectiveStatus distinguishes active, expired, and revoked links', () => {
  const refDate = new Date('2026-12-25T10:00:00.000Z');

  const active = getContractorLinkEffectiveStatus(
    { status: 'active', expiresAt: '2027-01-04T10:00:00.000Z' },
    refDate
  );
  assert.deepEqual(active, { effectiveStatus: 'active', daysRemaining: 10, isUsable: true });

  const expired = getContractorLinkEffectiveStatus(
    { status: 'active', expiresAt: '2026-12-24T10:00:00.000Z' },
    refDate
  );
  assert.deepEqual(expired, { effectiveStatus: 'expired', daysRemaining: 0, isUsable: false });

  const revoked = getContractorLinkEffectiveStatus(
    { status: 'revoked', expiresAt: '2027-06-01T10:00:00.000Z' },
    refDate
  );
  assert.deepEqual(revoked, { effectiveStatus: 'revoked', daysRemaining: 0, isUsable: false });
});

test('createExpiryIso clamps expiry days safely between 1 and 180 days', () => {
  const start = new Date('2026-12-25T00:00:00.000Z');
  assert.equal(createExpiryIso(14, start), '2027-01-08T00:00:00.000Z');
  assert.equal(createExpiryIso(0, start), '2026-12-26T00:00:00.000Z');
  assert.equal(createExpiryIso(365, start), '2027-06-23T00:00:00.000Z');
});

test('buildContractorEmailDraft populates PO value, site, link URL, and mailto href', () => {
  const link = makeMagicLink();
  const url = buildContractorPortalUrl(link.token, 'https://estatescafm.com');
  const draft = buildContractorEmailDraft(link, url);

  assert.match(draft.subject, /\[JAM College\] PO-2026-0004/);
  assert.match(draft.body, /Chubb Fire & Security Ltd/);
  assert.match(draft.body, /£576\.00/);
  assert.match(draft.body, /London House \(Main Reception\)/);
  assert.match(draft.body, new RegExp(link.token));
  assert.match(draft.body, /2027-01-15/);
  assert.equal(
    draft.mailtoHref.startsWith('mailto:service%40chubbfire.example.co.uk?subject='),
    true
  );
});

test('buildComplianceDocumentFromSubmission maps certificates, quotes, and invoices into Document Vault records', () => {
  // 1. Certificate submission
  const certDoc = buildComplianceDocumentFromSubmission(makeSubmission(), 'Sarah Jenkins');
  assert.ok(certDoc);
  assert.equal(certDoc.id, 'DOC-CP-SUB-001');
  assert.equal(certDoc.category, 'statutory_certificate');
  assert.equal(certDoc.entityType, 'purchase_order');
  assert.equal(certDoc.entityId, 'PO-DEMO-0004');
  assert.equal(certDoc.assetCode, 'FA-MAIN-01');
  assert.equal(certDoc.certificateNumber, 'BAFE-2026-9914');
  assert.equal(certDoc.expiryDate, '2027-12-24');
  assert.equal(certDoc.outcome, 'Pass');
  assert.match(certDoc.uploadedBy, /Approved by Sarah Jenkins/);

  // 2. Quote submission
  const quoteDoc = buildComplianceDocumentFromSubmission(
    makeSubmission({
      id: 'SUB-002',
      scopeType: 'callout',
      submissionType: 'quote',
      purchaseOrderId: undefined,
      poNumber: undefined,
      assetId: undefined,
      calloutId: 'CAL-2026-011',
      calloutRef: 'CAL-2026-011',
      fileName: 'Remedial-Quote-442.pdf',
      quotedGrossAmount: 1240,
      documentCategory: undefined,
      certificateType: undefined,
    }),
    'Sarah Jenkins'
  );
  assert.ok(quoteDoc);
  assert.equal(quoteDoc.category, 'contractor_quote');
  assert.equal(quoteDoc.entityType, 'callout');
  assert.equal(quoteDoc.entityId, 'CAL-2026-011');
  assert.match(quoteDoc.title, /Contractor Quote — Chubb Fire & Security Ltd \(CAL-2026-011\)/);

  // 3. Invoice submission
  const invDoc = buildComplianceDocumentFromSubmission(
    makeSubmission({
      id: 'SUB-003',
      submissionType: 'invoice',
      invoiceNumber: 'INV-BAFE-7741',
      invoiceDate: '2026-12-24',
      invoicedGrossAmount: 576,
      fileName: 'INV-BAFE-7741.pdf',
      documentCategory: undefined,
      certificateType: undefined,
      certificateNumber: undefined,
    }),
    'Sarah Jenkins'
  );
  assert.ok(invDoc);
  assert.equal(invDoc.category, 'invoice');
  assert.equal(invDoc.certificateNumber, 'INV-BAFE-7741');
  assert.match(invDoc.title, /Invoice INV-BAFE-7741 — Chubb Fire & Security Ltd \(PO-2026-0004\)/);

  // 4. Attendance-only update with no file returns null
  const noFile = buildComplianceDocumentFromSubmission(
    makeSubmission({
      id: 'SUB-004',
      submissionType: 'attendance_eta',
      fileName: undefined,
      storagePath: undefined,
      downloadUrl: undefined,
    }),
    'Sarah Jenkins'
  );
  assert.equal(noFile, null);
});
