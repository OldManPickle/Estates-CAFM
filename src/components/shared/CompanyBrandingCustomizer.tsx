import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import type { CompanyBrandingConfig } from '../../types';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import {
  DEFAULT_BRAND_PRIMARY_HEX,
  EXECUTIVE_BRAND_SWATCHES,
  brandHexToRgba,
  compressUploadedLogoFile,
  createDefaultCompanyBranding,
  evaluateBrandContrastWithWhite,
  isValidBrandHexColor,
  normalizeBrandHexColor,
} from '../../utils/companyBranding';

export interface CompanyBrandingCustomizerProps {
  value: CompanyBrandingConfig;
  companyName: string;
  companyCode?: string;
  onChange: (next: CompanyBrandingConfig) => void;
  compact?: boolean;
  showSaveActions?: boolean;
  isSaving?: boolean;
  saveSuccessMessage?: string | null;
  onSave?: (branding: CompanyBrandingConfig) => Promise<void> | void;
  onReset?: () => void;
}

/**
 * Reusable minimalist light-mode Company Logo & Brand Customisation Studio.
 * Shared across Company Onboarding Step 2 and Users & Branding Admin Settings.
 */
export const CompanyBrandingCustomizer: React.FC<CompanyBrandingCustomizerProps> = ({
  value,
  companyName,
  companyCode = 'ESTATES-HQ',
  onChange,
  compact = false,
  showSaveActions = false,
  isSaving = false,
  saveSuccessMessage = null,
  onSave,
  onReset,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hexDraft, setHexDraft] = useState<string>(value.primaryColor || DEFAULT_BRAND_PRIMARY_HEX);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  React.useEffect(() => {
    setHexDraft(value.primaryColor || DEFAULT_BRAND_PRIMARY_HEX);
  }, [value.primaryColor]);

  const effectivePrimary = useMemo(
    () => normalizeBrandHexColor(value.primaryColor),
    [value.primaryColor]
  );
  const contrast = useMemo(
    () => evaluateBrandContrastWithWhite(effectivePrimary),
    [effectivePrimary]
  );

  const previewDisplayName = (value.displayName || companyName || 'Your Organisation').trim();
  const previewLogo = (value.logoUrl || '').trim() || BRAND_ICON_SRC;
  const hasUploadedLogo = Boolean((value.logoUrl || '').trim());
  const previewPoNumber = `${value.poPrefix ? `${value.poPrefix}-` : 'PO-'}2027-014`;

  const update = (patch: Partial<CompanyBrandingConfig>) => {
    onChange({
      ...value,
      ...patch,
    });
  };

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressUploadedLogoFile(file);
      update({ logoUrl: dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process logo file.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const handleHexInputChange = (raw: string) => {
    setHexDraft(raw);
    if (isValidBrandHexColor(raw)) {
      update({ primaryColor: normalizeBrandHexColor(raw) });
    }
  };

  const handleResetDefaults = () => {
    const fresh = createDefaultCompanyBranding(companyName);
    onChange(fresh);
    setHexDraft(fresh.primaryColor);
    setUploadError(null);
    onReset?.();
  };

  return (
    <div
      id="company-branding-customizer"
      className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12 gap-5' : 'xl:grid-cols-12 gap-6'} items-start`}
    >
      {/* LEFT COLUMN: Controls */}
      <div className={`${compact ? 'lg:col-span-6' : 'xl:col-span-6'} space-y-5`}>
        <div>
          <h3 className="text-sm font-bold text-[#111827] dark:text-white tracking-tight">
            Customise Your Workspace Brand
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Upload your organisation&apos;s logo and choose a primary brand colour. Changes apply strictly to your company workspace, staff invites, QR portals, and exported PDFs.
          </p>
        </div>

        {/* 1. Company Logo Upload */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#111827] dark:text-slate-200">
            Company Logo
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border p-3.5 transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                : 'border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900'
            }`}
          >
            <div className="flex flex-wrap items-center gap-3.5">
              {/* Pure White Preview Tile */}
              <div className="w-16 h-16 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center p-2 shrink-0 shadow-2xs overflow-hidden">
                <img
                  src={previewLogo}
                  alt={`${previewDisplayName} logo preview`}
                  className="max-w-full max-h-full object-contain"
                />
              </div>

              <div className="flex-1 min-w-[180px] space-y-1.5">
                <div className="text-xs font-bold text-[#111827] dark:text-white truncate">
                  {hasUploadedLogo ? previewDisplayName : 'Using Default Estates CAFM Mark'}
                </div>
                <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  PNG, SVG, JPG or WebP · Displayed on a crisp white background
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <input
                    ref={fileInputRef}
                    id="company-logo-file-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      void handleFileSelected(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    id="company-logo-upload-btn"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F8F9FA] dark:hover:bg-slate-700 text-[11px] font-semibold text-[#111827] dark:text-white cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>{hasUploadedLogo ? 'Replace Logo' : 'Upload Logo'}</span>
                  </button>
                  {hasUploadedLogo && (
                    <button
                      id="company-logo-remove-btn"
                      type="button"
                      onClick={() => update({ logoUrl: '' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-700 text-[11px] font-semibold text-[#6B7280] dark:text-slate-300 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {uploadError && (
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-rose-700 dark:text-rose-400 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>
        </div>

        {/* 2. Primary Brand Colour & Contrast Check */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#111827] dark:text-slate-200 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>Primary Brand Colour</span>
            </label>
            <span className="text-[10px] text-[#6B7280] dark:text-slate-400">
              Safety amber &amp; red alerts remain locked
            </span>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-3">
            {/* 6 Executive Swatches */}
            <div className="flex flex-wrap items-center gap-2.5">
              {EXECUTIVE_BRAND_SWATCHES.map((swatch) => {
                const selected = effectivePrimary === swatch.hex;
                return (
                  <button
                    key={swatch.id}
                    id={`brand-swatch-${swatch.id}`}
                    type="button"
                    onClick={() => update({ primaryColor: swatch.hex })}
                    title={`${swatch.name} (${swatch.hex})`}
                    aria-label={`Select ${swatch.name} (${swatch.hex})`}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-[#111827] dark:ring-white scale-105'
                        : 'hover:scale-105 border border-black/10'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected && <Check className="w-4 h-4 text-white stroke-[2.75]" />}
                  </button>
                );
              })}

              {/* Native colour picker */}
              <label
                title="Choose any custom colour"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-[11px] font-semibold text-[#111827] dark:text-slate-200 cursor-pointer hover:border-slate-400"
              >
                <input
                  type="color"
                  value={effectivePrimary}
                  onChange={(e) => update({ primaryColor: normalizeBrandHexColor(e.target.value) })}
                  className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
                />
                <span>Custom</span>
              </label>
            </div>

            {/* Hex Input + WCAG AA Contrast Pill */}
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                id="brand-hex-input"
                type="text"
                value={hexDraft}
                onChange={(e) => handleHexInputChange(e.target.value)}
                maxLength={7}
                placeholder="#1E3A5F"
                aria-label="Primary brand hex colour"
                className="w-28 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-950 font-mono text-xs font-semibold text-[#111827] dark:text-white uppercase outline-none focus:border-slate-500"
              />
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                  contrast.passesAA
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                }`}
              >
                {contrast.passesAA ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{contrast.label}</span>
              </span>
            </div>
          </div>
        </div>

        {/* 3. Workspace Display Name, PO Prefix & PDF Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="brand-display-name-input"
              className="block text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1"
            >
              Workspace Display Name
            </label>
            <input
              id="brand-display-name-input"
              type="text"
              value={value.displayName || ''}
              onChange={(e) => update({ displayName: e.target.value })}
              placeholder={companyName || "e.g. St. Jude's College Estates"}
              maxLength={80}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#111827] dark:text-white outline-none focus:border-slate-500"
            />
          </div>
          <div>
            <label
              htmlFor="brand-po-prefix-input"
              className="block text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1"
            >
              Purchase Order (PO) Prefix
            </label>
            <input
              id="brand-po-prefix-input"
              type="text"
              value={value.poPrefix || ''}
              onChange={(e) =>
                update({
                  poPrefix: e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9-]/g, '')
                    .slice(0, 12),
                })
              }
              placeholder="e.g. STJ-PO"
              maxLength={12}
              className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs text-[#111827] dark:text-white uppercase outline-none focus:border-slate-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="brand-pdf-footer-input"
            className="block text-xs font-semibold text-[#111827] dark:text-slate-200 mb-1"
          >
            PDF Letterhead Footer (Optional)
          </label>
          <input
            id="brand-pdf-footer-input"
            type="text"
            value={value.pdfFooterText || ''}
            onChange={(e) => update({ pdfFooterText: e.target.value })}
            placeholder="e.g. Registered Charity No. 112233 · VAT GB123456789 · Estates Office"
            maxLength={160}
            className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#111827] dark:text-white outline-none focus:border-slate-500"
          />
        </div>

        {/* 4. Brand Application Scope Toggles */}
        <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
            Brand Application Settings
          </div>
          {(
            [
              {
                key: 'applyToSidebar' as const,
                label: 'Apply to Sidebar & Header',
                desc: 'Show your logo on a white tile, organisation name & primary button accent',
              },
              {
                key: 'applyToPdfs' as const,
                label: 'Apply to PO & Board Pack PDFs',
                desc: 'Stamp your logo, letterhead accent rule & footer onto Purchase Orders and reports',
              },
              {
                key: 'applyToPortals' as const,
                label: 'Apply to Public QR Portal, Login & Reception Gate',
                desc: 'Auto-brand staff sign-in cards, QR fault reporting & contractor arrival kiosk',
              },
              {
                key: 'hidePoweredByBadge' as const,
                label: 'Hide "Powered by Estates CAFM" subtitle',
                desc: 'Pure white-label sidebar header showing only your organisation name',
              },
            ]
          ).map((opt) => {
            const checked = Boolean(value[opt.key]);
            return (
              <label
                key={opt.key}
                className="flex items-start justify-between gap-3 py-1 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#111827] dark:text-white">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-[#6B7280] dark:text-slate-400">{opt.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => update({ [opt.key]: !checked })}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors cursor-pointer mt-0.5 ${
                    checked
                      ? 'border-transparent'
                      : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
                  }`}
                  style={checked ? { backgroundColor: effectivePrimary } : undefined}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-xs transform transition-transform mt-[1px] ${
                      checked ? 'translate-x-[17px]' : 'translate-x-[1px]'
                    }`}
                  />
                </button>
              </label>
            );
          })}
        </div>

        {/* Save / Reset Bar (used in Users & Branding Admin Settings) */}
        {showSaveActions && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              id="company-branding-reset-btn"
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F8F9FA] dark:hover:bg-slate-800 text-xs font-semibold text-[#6B7280] dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default</span>
            </button>

            <div className="flex items-center gap-2.5">
              {saveSuccessMessage && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saveSuccessMessage}</span>
                </span>
              )}
              {onSave && (
                <button
                  id="company-branding-save-btn"
                  type="button"
                  disabled={isSaving}
                  onClick={() => void onSave(value)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: effectivePrimary }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving Branding…' : 'Save & Apply Company Branding'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Live Real-Time Customised Preview */}
      <div className={`${compact ? 'lg:col-span-6' : 'xl:col-span-6'} space-y-3`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#111827] dark:text-white tracking-tight">
              Live Customised Preview
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Real-time preview of your brand across Workspace, Staff Sign-In &amp; PO PDFs
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: effectivePrimary }}
            />
            Live Preview
          </span>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-950 p-4 space-y-3.5">
          {/* Split Mini Preview: Sidebar + Branded Staff Sign-In */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            {/* Mini Sidebar Preview */}
            <div className="sm:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-3 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 pb-2 border-b border-[#E5E7EB] dark:border-slate-800">
                  <div className="w-7 h-7 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                    <img
                      src={previewLogo}
                      alt=""
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#111827] dark:text-white truncate leading-tight">
                      {previewDisplayName}
                    </div>
                    {!value.hidePoweredByBadge && (
                      <div className="text-[9px] text-[#6B7280] dark:text-slate-400 truncate">
                        Powered by {BRAND_NAME}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1 text-[11px]">
                  <div
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg font-semibold"
                    style={
                      value.applyToSidebar
                        ? {
                            backgroundColor: brandHexToRgba(effectivePrimary, 0.09),
                            color: effectivePrimary,
                            borderLeft: `3px solid ${effectivePrimary}`,
                          }
                        : undefined
                    }
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                    <span>Home Overview</span>
                  </div>
                  <div className="flex items-center gap-2 px-2 py-1 text-[#6B7280] dark:text-slate-400">
                    <Building2 className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                    <span>Asset Register</span>
                  </div>
                  <div className="flex items-center gap-2 px-2 py-1 text-[#6B7280] dark:text-slate-400">
                    <Wrench className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>Reactive &amp; Callouts</span>
                  </div>
                  <div className="flex items-center gap-2 px-2 py-1 text-[#6B7280] dark:text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>SFG20 Compliance</span>
                  </div>
                </div>
              </div>

              <div
                className="w-full py-1.5 rounded-lg text-center text-[11px] font-bold text-white"
                style={{
                  backgroundColor: value.applyToSidebar
                    ? effectivePrimary
                    : DEFAULT_BRAND_PRIMARY_HEX,
                }}
              >
                + New Job
              </div>
            </div>

            {/* Mini Branded Staff Sign-In Portal Card */}
            <div className="sm:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden flex flex-col justify-between">
              <div
                className="h-1.5 w-full"
                style={{
                  backgroundColor: value.applyToPortals
                    ? effectivePrimary
                    : DEFAULT_BRAND_PRIMARY_HEX,
                }}
              />
              <div className="p-3.5 text-center space-y-2.5 flex-1 flex flex-col justify-center">
                <div className="w-11 h-11 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center p-1.5 mx-auto shadow-2xs overflow-hidden">
                  <img
                    src={previewLogo}
                    alt=""
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#111827] dark:text-white truncate">
                    {previewDisplayName}
                  </div>
                  <div className="text-[10px] text-[#6B7280] dark:text-slate-400">
                    Staff Sign-In &amp; QR Fault Portal ·{' '}
                    <span className="font-mono font-semibold text-[#111827] dark:text-slate-200">
                      {companyCode || 'CODE'}
                    </span>
                  </div>
                </div>
                <div className="space-y-1.5 text-left">
                  <div className="h-6 rounded-md bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 px-2 flex items-center text-[10px] text-[#6B7280]">
                    alex.carter · 6-digit PIN
                  </div>
                  <div
                    className="h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-white"
                    style={{
                      backgroundColor: value.applyToPortals
                        ? effectivePrimary
                        : DEFAULT_BRAND_PRIMARY_HEX,
                    }}
                  >
                    Sign In to Workspace
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mini Exported Purchase Order PDF Preview */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
            <div
              className="h-1 w-full"
              style={{
                backgroundColor: value.applyToPdfs
                  ? effectivePrimary
                  : DEFAULT_BRAND_PRIMARY_HEX,
              }}
            />
            <div className="p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-md bg-white border border-[#E5E7EB] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                    <img
                      src={previewLogo}
                      alt=""
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#111827] dark:text-white truncate">
                      {previewDisplayName}
                    </div>
                    <div className="text-[10px] text-[#6B7280] dark:text-slate-400">
                      Official Purchase Order &amp; SFG20 Board Pack Letterhead
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[10px] font-bold text-[#111827] dark:text-white">
                    {previewPoNumber}
                  </div>
                  <div className="text-[10px] font-mono text-[#6B7280] dark:text-slate-400">
                    £1,320.00 inc VAT
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1.5 text-[#6B7280] dark:text-slate-400">
                  <FileText className="w-3 h-3" />
                  <span>Emergency boiler valve replacement &amp; combustion check</span>
                </span>
                <span className="font-mono font-bold text-[#111827] dark:text-white">£1,320</span>
              </div>

              {value.pdfFooterText && (
                <div className="text-[9px] text-[#6B7280] dark:text-slate-400 truncate border-t border-[#E5E7EB] dark:border-slate-800 pt-1.5">
                  {value.pdfFooterText}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
