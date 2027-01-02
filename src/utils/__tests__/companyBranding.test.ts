import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BRAND_PRIMARY_HEX,
  EXECUTIVE_BRAND_SWATCHES,
  buildBrandedStaffInviteText,
  createDefaultCompanyBranding,
  darkenBrandHex,
  evaluateBrandContrastWithWhite,
  isSafeCompanyLogoUrl,
  isValidBrandHexColor,
  normalizeBrandHexColor,
  resolveEffectiveCompanyBranding,
  sanitizeCompanyBrandingInput,
} from '../companyBranding';
import type { CompanyRecord } from '../../types';

test('normalizeBrandHexColor and isValidBrandHexColor validate and normalise hex codes cleanly', () => {
  assert.equal(normalizeBrandHexColor('#1e3a5f'), '#1E3A5F');
  assert.equal(normalizeBrandHexColor('0f766e'), '#0F766E');
  assert.equal(normalizeBrandHexColor('#abc'), '#AABBCC');
  assert.equal(normalizeBrandHexColor('not-a-color'), DEFAULT_BRAND_PRIMARY_HEX);
  assert.equal(isValidBrandHexColor('#1E3A5F'), true);
  assert.equal(isValidBrandHexColor('#12345'), false);
});

test('evaluateBrandContrastWithWhite passes WCAG AA for all executive swatches and warns on pale colours', () => {
  for (const swatch of EXECUTIVE_BRAND_SWATCHES) {
    const check = evaluateBrandContrastWithWhite(swatch.hex);
    assert.equal(check.passesAA, true, `Expected ${swatch.name} (${swatch.hex}) to pass WCAG AA`);
    assert.ok(check.ratio >= 4.5);
  }
  const pale = evaluateBrandContrastWithWhite('#E5E7EB');
  assert.equal(pale.passesAA, false);
  assert.ok(pale.label.includes('Low Contrast'));
});

test('isSafeCompanyLogoUrl accepts HTTPS, local paths, and compressed data URLs while rejecting scripts', () => {
  assert.equal(isSafeCompanyLogoUrl(''), true);
  assert.equal(isSafeCompanyLogoUrl('/brand-icon.png'), true);
  assert.equal(isSafeCompanyLogoUrl('https://cdn.example.co.uk/logo.png'), true);
  assert.equal(isSafeCompanyLogoUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeCompanyLogoUrl('javascript:alert(1)'), false);
  assert.equal(isSafeCompanyLogoUrl('data:text/html;base64,PHNjcmlwdD4='), false);
});

test('resolveEffectiveCompanyBranding merges company.branding cleanly and computes hover/tint tokens', () => {
  const company: CompanyRecord = {
    id: 'co-stjude',
    name: "St. Jude's College",
    code: 'STJUDE-EST',
    status: 'active',
    createdAt: '2027-01-01T00:00:00Z',
    updatedAt: '2027-01-01T00:00:00Z',
    branding: {
      ...createDefaultCompanyBranding("St. Jude's College"),
      logoUrl: 'data:image/png;base64,iVBORw0KGgo=',
      primaryColor: '#1E3A5F',
      displayName: "St. Jude's College Estates",
      poPrefix: 'STJ-PO',
      pdfFooterText: 'Registered Charity No. 112233',
    },
  };

  const resolved = resolveEffectiveCompanyBranding(company);
  assert.equal(resolved.isCustomised, true);
  assert.equal(resolved.hasCustomLogo, true);
  assert.equal(resolved.displayName, "St. Jude's College Estates");
  assert.equal(resolved.primaryColor, '#1E3A5F');
  assert.equal(resolved.hoverColor, darkenBrandHex('#1E3A5F', 0.14));
  assert.equal(resolved.poPrefix, 'STJ-PO');
  assert.equal(resolved.pdfFooterText, 'Registered Charity No. 112233');
  assert.ok(resolved.tintBg.startsWith('rgba('));
});

test('sanitizeCompanyBrandingInput strips unsafe logo URLs and normalises PO prefix', () => {
  const clean = sanitizeCompanyBrandingInput({
    logoUrl: 'javascript:evil()',
    primaryColor: '0f766e',
    poPrefix: 'stj po 27!!',
    applyToSidebar: true,
    applyToPdfs: false,
    applyToPortals: true,
  });
  assert.equal(clean.logoUrl, '');
  assert.equal(clean.primaryColor, '#0F766E');
  assert.equal(clean.poPrefix, 'STJPO27');
  assert.equal(clean.applyToPdfs, false);
});

test('buildBrandedStaffInviteText formats branded handover details cleanly', () => {
  const text = buildBrandedStaffInviteText({
    companyDisplayName: "St. Jude's College Estates",
    companyCode: 'STJUDE-EST',
    memberName: 'Tom Davies',
    username: 'tom.davies',
    roleLabel: 'Field Engineer',
    hasPinConfigured: true,
    temporaryPin: '482910',
    appUrl: 'https://estatescafm.com',
  });
  assert.ok(text.includes("Welcome to the St. Jude's College Estates Estates Portal"));
  assert.ok(text.includes('Company Access Code: STJUDE-EST'));
  assert.ok(text.includes('Username: tom.davies'));
  assert.ok(text.includes('Initial 6-Digit PIN: 482910'));
});
