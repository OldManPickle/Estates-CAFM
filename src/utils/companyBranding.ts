import type { CompanyBrandingConfig, CompanyRecord } from '../types';
import { BRAND_ICON_SRC, BRAND_NAME } from './branding';

export interface BrandSwatchOption {
  id: string;
  name: string;
  hex: string;
}

export const EXECUTIVE_BRAND_SWATCHES: BrandSwatchOption[] = [
  { id: 'deep-navy', name: 'Deep Navy', hex: '#1E3A5F' },
  { id: 'forest-emerald', name: 'Forest Emerald', hex: '#0F766E' },
  { id: 'heritage-burgundy', name: 'Heritage Burgundy', hex: '#881337' },
  { id: 'royal-indigo', name: 'Royal Indigo', hex: '#3730A3' },
  { id: 'slate-charcoal', name: 'Slate Charcoal', hex: '#111827' },
  { id: 'warm-ochre', name: 'Warm Ochre', hex: '#B45309' },
];

export const DEFAULT_BRAND_PRIMARY_HEX = '#111827';
const BRANDING_STORAGE_PREFIX = 'estates_cafm_company_branding_v1:';
const HEX_6_RE = /^#[0-9A-Fa-f]{6}$/;

export function createDefaultCompanyBranding(companyName?: string): CompanyBrandingConfig {
  return {
    logoUrl: '',
    iconUrl: '',
    primaryColor: DEFAULT_BRAND_PRIMARY_HEX,
    displayName: (companyName || '').trim(),
    tagline: '',
    poPrefix: '',
    pdfFooterText: '',
    applyToSidebar: true,
    applyToPdfs: true,
    applyToPortals: true,
    hidePoweredByBadge: false,
  };
}

export function normalizeBrandHexColor(raw?: string | null): string {
  if (!raw) return DEFAULT_BRAND_PRIMARY_HEX;
  let cleaned = raw.trim().toUpperCase();
  if (!cleaned.startsWith('#')) cleaned = `#${cleaned}`;
  if (/^#[0-9A-F]{3}$/.test(cleaned)) {
    cleaned = `#${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}${cleaned[3]}${cleaned[3]}`;
  }
  return HEX_6_RE.test(cleaned) ? cleaned : DEFAULT_BRAND_PRIMARY_HEX;
}

export function isValidBrandHexColor(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return HEX_6_RE.test(withHash);
}

export function isSafeCompanyLogoUrl(url?: string | null): boolean {
  if (!url || !url.trim()) return true;
  const v = url.trim();
  if (v.length > 260_000) return false; // guard against huge payloads in Firestore
  if (v.startsWith('https://') || v.startsWith('http://') || v.startsWith('/')) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(v)) {
    return true;
  }
  return false;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeBrandHexColor(hex).slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export interface WcagContrastCheck {
  ratio: number;
  passesAA: boolean;
  passesAAA: boolean;
  label: string;
}

/**
 * Evaluates WCAG 2.1 contrast ratio of white (#FFFFFF) text on the chosen primary brand colour.
 */
export function evaluateBrandContrastWithWhite(hex: string): WcagContrastCheck {
  const { r, g, b } = hexToRgb(hex);
  const lumBg = relativeLuminance(r, g, b);
  const ratio = Math.round(((1.05 / (lumBg + 0.05)) * 100)) / 100;
  const passesAAA = ratio >= 7.0;
  const passesAA = ratio >= 4.5;
  return {
    ratio,
    passesAA,
    passesAAA,
    label: passesAAA
      ? `WCAG AAA (${ratio.toFixed(1)}:1)`
      : passesAA
      ? `WCAG AA Contrast Pass (${ratio.toFixed(1)}:1)`
      : `Low Contrast (${ratio.toFixed(1)}:1 — choose a darker shade)`,
  };
}

export function darkenBrandHex(hex: string, factor = 0.14): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const dr = clamp(r * (1 - factor));
  const dg = clamp(g * (1 - factor));
  const db = clamp(b * (1 - factor));
  return `#${dr.toString(16).padStart(2, '0')}${dg.toString(16).padStart(2, '0')}${db
    .toString(16)
    .padStart(2, '0')}`.toUpperCase();
}

export function brandHexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function sanitizeCompanyBrandingInput(
  raw: Partial<CompanyBrandingConfig> | undefined | null,
  fallbackCompanyName?: string
): CompanyBrandingConfig {
  const base = createDefaultCompanyBranding(fallbackCompanyName);
  if (!raw) return base;
  const logoUrl = (raw.logoUrl || '').trim();
  const iconUrl = (raw.iconUrl || '').trim();
  return {
    logoUrl: isSafeCompanyLogoUrl(logoUrl) ? logoUrl : '',
    iconUrl: isSafeCompanyLogoUrl(iconUrl) ? iconUrl : '',
    primaryColor: normalizeBrandHexColor(raw.primaryColor),
    displayName: (raw.displayName ?? base.displayName ?? '').trim().slice(0, 80),
    tagline: (raw.tagline || '').trim().slice(0, 100),
    poPrefix: (raw.poPrefix || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 12),
    pdfFooterText: (raw.pdfFooterText || '').trim().slice(0, 160),
    applyToSidebar: raw.applyToSidebar !== false,
    applyToPdfs: raw.applyToPdfs !== false,
    applyToPortals: raw.applyToPortals !== false,
    hidePoweredByBadge: Boolean(raw.hidePoweredByBadge),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    ...(raw.updatedBy ? { updatedBy: raw.updatedBy.trim().slice(0, 80) } : {}),
  };
}

export function loadLocalCompanyBranding(companyId?: string | null): CompanyBrandingConfig | null {
  if (typeof window === 'undefined' || !companyId) return null;
  try {
    const raw = window.localStorage.getItem(`${BRANDING_STORAGE_PREFIX}${companyId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CompanyBrandingConfig>;
    return sanitizeCompanyBrandingInput(parsed);
  } catch {
    return null;
  }
}

export function saveLocalCompanyBranding(
  companyId: string,
  branding: CompanyBrandingConfig
): void {
  if (typeof window === 'undefined' || !companyId) return;
  try {
    window.localStorage.setItem(
      `${BRANDING_STORAGE_PREFIX}${companyId}`,
      JSON.stringify(branding)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalCompanyBranding(companyId: string): void {
  if (typeof window === 'undefined' || !companyId) return;
  try {
    window.localStorage.removeItem(`${BRANDING_STORAGE_PREFIX}${companyId}`);
  } catch {
    // ignore storage errors
  }
}

export interface ResolvedWorkspaceBranding {
  isCustomised: boolean;
  hasCustomLogo: boolean;
  logoSrc: string;
  iconSrc: string;
  displayName: string;
  subtitle: string;
  primaryColor: string;
  hoverColor: string;
  tintBg: string;
  tintBorder: string;
  poPrefix: string;
  pdfFooterText: string;
  applyToSidebar: boolean;
  applyToPdfs: boolean;
  applyToPortals: boolean;
  hidePoweredByBadge: boolean;
  raw: CompanyBrandingConfig;
}

export function resolveEffectiveCompanyBranding(
  company?: CompanyRecord | null,
  override?: CompanyBrandingConfig | null
): ResolvedWorkspaceBranding {
  const local = !override && company?.id ? loadLocalCompanyBranding(company.id) : null;
  const source = override || company?.branding || local || createDefaultCompanyBranding(company?.name);
  const safe = sanitizeCompanyBrandingInput(source, company?.name);

  const hasCustomLogo = Boolean(safe.logoUrl && safe.logoUrl.trim().length > 0);
  const hasCustomColor = safe.primaryColor !== DEFAULT_BRAND_PRIMARY_HEX;
  const hasCustomName = Boolean(
    safe.displayName &&
      safe.displayName.trim().length > 0 &&
      safe.displayName.trim() !== BRAND_NAME
  );
  const isCustomised = hasCustomLogo || hasCustomColor || hasCustomName;

  const primaryColor = safe.primaryColor;
  return {
    isCustomised,
    hasCustomLogo,
    logoSrc: hasCustomLogo ? safe.logoUrl! : BRAND_ICON_SRC,
    iconSrc: safe.iconUrl ? safe.iconUrl : hasCustomLogo ? safe.logoUrl! : BRAND_ICON_SRC,
    displayName: safe.displayName || company?.name || BRAND_NAME,
    subtitle: safe.tagline || (safe.hidePoweredByBadge ? '' : `Powered by ${BRAND_NAME}`),
    primaryColor,
    hoverColor: darkenBrandHex(primaryColor, 0.14),
    tintBg: brandHexToRgba(primaryColor, 0.08),
    tintBorder: brandHexToRgba(primaryColor, 0.24),
    poPrefix: safe.poPrefix || '',
    pdfFooterText: safe.pdfFooterText || '',
    applyToSidebar: safe.applyToSidebar,
    applyToPdfs: safe.applyToPdfs,
    applyToPortals: safe.applyToPortals,
    hidePoweredByBadge: Boolean(safe.hidePoweredByBadge),
    raw: safe,
  };
}

/**
 * Injects tenant CSS custom properties on :root so active controls & buttons reflect company brand colour.
 */
export function applyCompanyBrandingCssVars(resolved: ResolvedWorkspaceBranding): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const color = resolved.applyToSidebar ? resolved.primaryColor : DEFAULT_BRAND_PRIMARY_HEX;
  root.style.setProperty('--cafm-brand-primary', color);
  root.style.setProperty('--cafm-brand-hover', darkenBrandHex(color, 0.14));
  root.style.setProperty('--cafm-brand-tint', brandHexToRgba(color, 0.08));
  root.style.setProperty('--cafm-brand-border', brandHexToRgba(color, 0.24));
}

/**
 * Resizes an uploaded logo image file cleanly on a transparent canvas (max 360x140 PNG)
 * so it fits comfortably inside Firestore company metadata and renders in jsPDF without CORS errors.
 */
export async function compressUploadedLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, WebP, or SVG image file.');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Logo image must be smaller than 4 MB.');
  }

  // Keep clean small SVGs directly as base64 data URI when <= 40 KB
  if (file.type === 'image/svg+xml' && file.size <= 40_000) {
    const text = await file.text();
    if (/<script[\s>]|on\w+\s*=/i.test(text)) {
      throw new Error('SVG contains unsupported script content. Please upload a clean logo SVG or PNG.');
    }
    const base64 = btoa(unescape(encodeURIComponent(text)));
    return `data:image/svg+xml;base64,${base64}`;
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected logo file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        const maxW = 360;
        const maxH = 140;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser canvas is unavailable for image resizing.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const pngDataUrl = canvas.toDataURL('image/png');
        if (pngDataUrl.length <= 160_000) {
          resolve(pngDataUrl);
          return;
        }
        // Fallback to high-quality WebP/JPEG if PNG is still large
        resolve(canvas.toDataURL('image/webp', 0.9));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function buildBrandedStaffInviteText(input: {
  companyDisplayName: string;
  companyCode: string;
  memberName: string;
  username: string;
  roleLabel: string;
  hasPinConfigured: boolean;
  temporaryPin?: string;
  appUrl: string;
}): string {
  const lines = [
    `Welcome to the ${input.companyDisplayName} Estates Portal`,
    ``,
    `Hi ${input.memberName},`,
    `Your ${input.roleLabel} account is ready. Sign in using the details below:`,
    ``,
    `Portal Link: ${input.appUrl}`,
    `Company Access Code: ${input.companyCode}`,
    `Username: ${input.username}`,
    input.temporaryPin
      ? `Initial 6-Digit PIN: ${input.temporaryPin} (please keep confidential)`
      : input.hasPinConfigured
      ? `PIN: Configured by your Estates Administrator`
      : `PIN: Choose your own 6-digit PIN on first sign-in`,
    ``,
    `Powered by ${BRAND_NAME}`,
  ];
  return lines.join('\n');
}
