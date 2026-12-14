import React, { useEffect, useState, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Droplets,
  Flame,
  Hammer,
  Info,
  Loader2,
  Lock,
  MapPin,
  PhoneCall,
  PlusCircle,
  Send,
  ShieldAlert,
  Thermometer,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  PortalRouteParams,
  PublicAssetActiveTicketAlert,
  PublicFaultCategory,
  PublicFaultUrgency,
  PublicQrAssetCard,
  PublicReactiveReport,
  TenantBrandingSettings,
} from '../../types/tenantPortal';
import {
  compressCameraPhotoToThumbnail,
  getContrastingTextColor,
  hexToRgba,
  PUBLIC_FAULT_CATEGORIES,
  resolvePublicPortalContext,
  submitPublicReactiveReport,
} from '../../services/tenantPortalService';

interface BrandedPublicPortalPageProps {
  routeParams: PortalRouteParams;
  /** Optional live preview override when launched from Admin QR Studio */
  previewBrandingOverride?: TenantBrandingSettings;
  previewAssetOverride?: PublicQrAssetCard | null;
  previewActiveAlertOverride?: PublicAssetActiveTicketAlert | null;
  onExitPreview?: () => void;
  onReportSubmitted?: (report: PublicReactiveReport) => void;
}

const CATEGORY_META: Record<
  PublicFaultCategory,
  { label: string; subtitle: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  HVAC: { label: 'HVAC', subtitle: 'Heating, AC & ventilation', Icon: Thermometer },
  Plumbing: { label: 'Plumbing', subtitle: 'Leaks, water & drains', Icon: Droplets },
  Electrical: { label: 'Electrical', subtitle: 'Power, sockets & lights', Icon: Zap },
  Fabric: { label: 'Fabric', subtitle: 'Doors, windows & walls', Icon: Hammer },
  'Fire/Safety': { label: 'Fire / Safety', subtitle: 'Alarms, exits & hazards', Icon: Flame },
  Other: { label: 'Other', subtitle: 'General estates issue', Icon: Wrench },
};

export const BrandedPublicPortalPage: React.FC<BrandedPublicPortalPageProps> = ({
  routeParams,
  previewBrandingOverride,
  previewAssetOverride,
  previewActiveAlertOverride,
  onExitPreview,
  onReportSubmitted,
}) => {
  const [isLoading, setIsLoading] = useState<boolean>(!previewBrandingOverride);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [branding, setBranding] = useState<TenantBrandingSettings | null>(
    previewBrandingOverride || null
  );
  const [resolvedAsset, setResolvedAsset] = useState<PublicQrAssetCard | null>(
    previewAssetOverride ?? null
  );
  const [activeAlert, setActiveAlert] = useState<PublicAssetActiveTicketAlert | null>(
    previewActiveAlertOverride ?? null
  );
  const [logoLoadError, setLogoLoadError] = useState<boolean>(false);

  // Form State
  const [site, setSite] = useState<string>(
    previewAssetOverride?.building || routeParams.site || ''
  );
  const [locationText, setLocationText] = useState<string>(
    previewAssetOverride?.location || routeParams.loc || ''
  );
  const [category, setCategory] = useState<PublicFaultCategory>('HVAC');
  const [urgency, setUrgency] = useState<PublicFaultUrgency>('Routine');
  const [description, setDescription] = useState<string>('');
  const [photoThumbnail, setPhotoThumbnail] = useState<string>('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState<boolean>(false);
  const [reporterName, setReporterName] = useState<string>('');
  const [reporterEmail, setReporterEmail] = useState<string>('');

  // Submission & Receipt State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<PublicReactiveReport | null>(null);
  const [copiedRef, setCopiedRef] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (previewBrandingOverride) {
      setBranding(previewBrandingOverride);
      setLogoLoadError(false);
      setNotFound(false);
      setIsLoading(false);
      if (previewAssetOverride !== undefined) {
        setResolvedAsset(previewAssetOverride);
      }
      if (previewActiveAlertOverride !== undefined) {
        setActiveAlert(previewActiveAlertOverride);
      }
      if (previewAssetOverride) {
        setSite(previewAssetOverride.building);
        setLocationText(previewAssetOverride.location);
      } else {
        setSite(routeParams.site || previewBrandingOverride.sites[0] || '');
        setLocationText(routeParams.loc || '');
      }
      return;
    }

    const loadContext = async () => {
      setIsLoading(true);
      setFormError(null);
      try {
        const ctx = await resolvePublicPortalContext(routeParams);
        if (cancelled) return;
        if (ctx.notFound) {
          setNotFound(true);
          setBranding(null);
        } else {
          setNotFound(false);
          setBranding(ctx.branding);
          setLogoLoadError(false);
          setResolvedAsset(ctx.resolvedAsset);
          setActiveAlert(ctx.activeTicketAlert);
          setSite(ctx.preFilledSite || ctx.branding.sites[0] || '');
          setLocationText(ctx.preFilledLocation || '');
        }
      } catch (err) {
        if (!cancelled) {
          setFormError(err instanceof Error ? err.message : 'Unable to load portal.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadContext();
    return () => {
      cancelled = true;
    };
  }, [
    routeParams.portal,
    routeParams.site,
    routeParams.loc,
    routeParams.asset,
    previewBrandingOverride,
    previewAssetOverride,
    previewActiveAlertOverride,
  ]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressCameraPhotoToThumbnail(file);
      setPhotoThumbnail(compressed);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not attach image. Please try another photo.'
      );
    } finally {
      setIsCompressingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branding) return;
    setFormError(null);

    const finalSite = (resolvedAsset?.building || site || '').trim();
    const finalLocation = (resolvedAsset?.location || locationText || '').trim();
    const finalDescription = description.trim();

    if (!finalSite) {
      setFormError('Please select or enter the building / site.');
      return;
    }
    if (!finalLocation) {
      setFormError('Please enter the room, floor, or area.');
      return;
    }
    if (finalDescription.length < 3) {
      setFormError('Please describe the fault so our maintenance team can respond.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { report } = await submitPublicReactiveReport({
        tenantId: branding.tenantId,
        tenantSlug: branding.tenantSlug,
        site: finalSite,
        location: finalLocation,
        assetId: resolvedAsset?.assetId || routeParams.asset,
        assetCode: resolvedAsset?.assetCode,
        assetDescription: resolvedAsset?.assetDescription,
        category,
        urgency,
        description: finalDescription,
        reporterName: reporterName.trim() || undefined,
        reporterEmail: reporterEmail.trim() || undefined,
        photoThumbnail: photoThumbnail || undefined,
      });

      setSubmittedReport(report);
      if (report.assetId) {
        setActiveAlert({
          assetId: report.assetId,
          tenantId: branding.tenantId,
          referenceNumber: report.referenceNumber,
          status: 'active',
          category: report.category,
          summary: report.description.slice(0, 240),
          createdAt: report.createdAt,
          updatedAt: report.updatedAt,
        });
      }
      if (onReportSubmitted) {
        onReportSubmitted(report);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit your report. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForAnotherReport = () => {
    setSubmittedReport(null);
    setDescription('');
    setPhotoThumbnail('');
    setUrgency('Routine');
    setFormError(null);
    setCopiedRef(false);
    if (!resolvedAsset) {
      setLocationText(routeParams.loc || '');
    }
  };

  const handleCopyRef = () => {
    if (!submittedReport) return;
    navigator.clipboard?.writeText(submittedReport.referenceNumber);
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center p-6 text-slate-700">
        <Loader2 className="w-8 h-8 animate-spin text-teal-700 mb-3" />
        <p className="text-sm font-medium text-slate-600">Loading maintenance reporting portal...</p>
      </div>
    );
  }

  if (notFound || !branding) {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Maintenance Portal Not Found</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            We could not locate an active maintenance reporting portal for{' '}
            <span className="font-mono font-semibold text-slate-800">{routeParams.portal}</span>.
            Please re-scan the QR sticker on site or contact your building helpdesk.
          </p>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="mt-6 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Admin Studio
            </button>
          )}
        </div>
      </div>
    );
  }

  const primaryColor = branding.primaryColor || '#0F766E';
  const headerTextColor = getContrastingTextColor(primaryColor);
  const isAssetLocked = Boolean(resolvedAsset);
  const isSitePreFilled = Boolean(routeParams.site && !isAssetLocked);
  const companyInitials =
    branding.companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'EM';

  const siteOptions = Array.from(
    new Set([
      ...(branding.sites || []),
      ...(routeParams.site ? [routeParams.site] : []),
      ...(site && !branding.sites.includes(site) ? [site] : []),
    ])
  ).filter(Boolean);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col antialiased">
      {/* Optional Admin Preview Exit Bar (ONLY shown inside Admin Live Preview mode, never on public URLs) */}
      {onExitPreview && (
        <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between gap-3 text-xs border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-200 truncate">
              Live Customer Portal Preview · /{branding.tenantSlug}
            </span>
          </div>
          <button
            type="button"
            onClick={onExitPreview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold transition shrink-0 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to QR Studio</span>
          </button>
        </div>
      )}

      {/* White-Labeled Organization Header Bar */}
      <header
        style={{ backgroundColor: primaryColor, color: headerTextColor }}
        className="w-full shadow-xs"
      >
        <div className="max-w-xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3.5">
          {branding.logoUrl && !logoLoadError ? (
            <div className="w-11 h-11 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src={branding.logoUrl}
                alt={`${branding.companyName} logo`}
                referrerPolicy="no-referrer"
                onError={() => setLogoLoadError(true)}
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-bold text-base tracking-tight border"
              style={{
                backgroundColor:
                  headerTextColor === '#FFFFFF'
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(15,23,42,0.08)',
                borderColor:
                  headerTextColor === '#FFFFFF'
                    ? 'rgba(255,255,255,0.28)'
                    : 'rgba(15,23,42,0.16)',
              }}
            >
              {companyInitials}
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight leading-tight truncate">
              {branding.companyName}
            </h1>
            <p
              className="text-xs font-medium truncate mt-0.5"
              style={{ opacity: 0.86 }}
            >
              Reactive Maintenance &amp; Fault Reporting
            </p>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Emergency Escalation Notice */}
        {branding.emergencyBannerText && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-xs sm:text-sm text-rose-950 leading-relaxed">
              <p className="font-semibold text-rose-900">Emergency Safety Notice</p>
              <p className="mt-0.5 text-rose-800">{branding.emergencyBannerText}</p>
            </div>
          </div>
        )}

        {/* Receipt Confirmation View */}
        {submittedReport ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6 animate-fadeIn">
            <div className="text-center space-y-3">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
                style={{
                  backgroundColor: hexToRgba(primaryColor, 0.12),
                  color: primaryColor,
                }}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Fault Report Logged</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Your request has been sent straight to the {branding.companyName} maintenance team.
                </p>
              </div>
            </div>

            {/* RX Reference Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-slate-500 block">
                  Ticket Reference Number
                </span>
                <span className="text-2xl font-bold font-mono tracking-tight text-slate-950 tabular-nums">
                  {submittedReport.referenceNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
              >
                {copiedRef ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-slate-500" />
                    <span>Copy Reference</span>
                  </>
                )}
              </button>
            </div>

            {/* SLA & Summary Metadata */}
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-sm">
              <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                <span className="text-slate-500 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  Target SLA
                </span>
                <span className="font-semibold text-slate-900 text-right">
                  {submittedReport.slaTargetLabel}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                <span className="text-slate-500">Location</span>
                <span className="font-medium text-slate-900 text-right">
                  {submittedReport.site} · {submittedReport.location}
                </span>
              </div>
              {submittedReport.assetCode && (
                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                  <span className="text-slate-500">Asset Tag</span>
                  <span className="font-mono font-semibold text-slate-900 text-right">
                    {submittedReport.assetCode}
                  </span>
                </div>
              )}
              <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                <span className="text-slate-500">Category · Urgency</span>
                <span className="font-medium text-slate-900 text-right">
                  {submittedReport.category} · {submittedReport.urgency}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetForAnotherReport}
              style={{ backgroundColor: primaryColor, color: headerTextColor }}
              className="w-full h-12 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-xs hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Submit Another Job for {branding.companyName}</span>
            </button>
          </section>
        ) : (
          /* Public 4-Tap Fault Intake Form */
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Welcome Message */}
            {branding.welcomeMessage && (
              <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                {branding.welcomeMessage}
              </p>
            )}

            {/* Duplicate Open Ticket Warning Banner for Scanned Assets */}
            {activeAlert && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0 text-xs sm:text-sm">
                  <p className="font-semibold text-amber-950">
                    Note: Ticket{' '}
                    <span className="font-mono">{activeAlert.referenceNumber}</span> is already
                    open for this asset
                  </p>
                  <p className="text-amber-900/90 mt-0.5 leading-relaxed">
                    {activeAlert.category} · {activeAlert.summary}
                  </p>
                  <p className="text-amber-800 text-xs mt-1">
                    Our engineers are already aware. Only submit below if you are reporting a
                    separate or worsening fault.
                  </p>
                </div>
              </div>
            )}

            {/* Step 1: Smart Context Location / Asset Card */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4" style={{ color: primaryColor }} />
                  <span>Location &amp; Equipment</span>
                </h2>
                {isAssetLocked && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Lock className="w-3.5 h-3.5" />
                    QR Verified
                  </span>
                )}
              </div>

              {isAssetLocked && resolvedAsset ? (
                <div
                  className="rounded-xl p-4 border space-y-1.5"
                  style={{
                    backgroundColor: hexToRgba(primaryColor, 0.06),
                    borderColor: hexToRgba(primaryColor, 0.28),
                  }}
                >
                  <p className="text-base font-bold text-slate-950 leading-snug">
                    {resolvedAsset.assetDescription} —{' '}
                    <span className="font-mono">{resolvedAsset.assetCode}</span>
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-slate-700">
                    {resolvedAsset.building}
                    {resolvedAsset.location ? ` · ${resolvedAsset.location}` : ''}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="portal-site"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Building / Site <span className="text-rose-600">*</span>
                    </label>
                    {siteOptions.length > 0 ? (
                      <select
                        id="portal-site"
                        value={site}
                        onChange={(e) => setSite(e.target.value)}
                        required
                        className="w-full h-12 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2"
                        style={{ '--tw-ring-color': primaryColor } as React.CSSProperties}
                      >
                        <option value="" disabled>
                          Select building or site...
                        </option>
                        {siteOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="portal-site"
                        type="text"
                        value={site}
                        onChange={(e) => setSite(e.target.value)}
                        placeholder="e.g., Main Building"
                        required
                        className="w-full h-12 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2"
                      />
                    )}
                    {isSitePreFilled && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Pre-filled from location QR code
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="portal-location"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Room / Zone <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="portal-location"
                      type="text"
                      value={locationText}
                      onChange={(e) => setLocationText(e.target.value)}
                      placeholder="e.g., Level 2 Kitchen, Room 204"
                      required
                      maxLength={256}
                      className="w-full h-12 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Step 2: Category Tap Grid (6 Categories) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
              <h2 className="text-sm font-semibold text-slate-900">1. What type of issue is it?</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {PUBLIC_FAULT_CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const Icon = meta.Icon;
                  const isActive = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      style={
                        isActive
                          ? {
                              borderColor: primaryColor,
                              backgroundColor: hexToRgba(primaryColor, 0.08),
                            }
                          : undefined
                      }
                      className={`min-h-[72px] p-3 rounded-xl border-2 text-left flex flex-col justify-between transition cursor-pointer ${
                        isActive
                          ? 'text-slate-950 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <Icon
                        className="w-5 h-5 mb-1.5 shrink-0"
                        style={{ color: isActive ? primaryColor : '#64748B' }}
                      />
                      <div>
                        <div className="text-sm font-semibold leading-tight">{meta.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-tight">
                          {meta.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 3: Urgency Toggle */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
              <h2 className="text-sm font-semibold text-slate-900">2. How urgent is this?</h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setUrgency('Routine')}
                  style={
                    urgency === 'Routine'
                      ? {
                          borderColor: primaryColor,
                          backgroundColor: hexToRgba(primaryColor, 0.08),
                        }
                      : undefined
                  }
                  className={`min-h-[64px] p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                    urgency === 'Routine'
                      ? 'text-slate-950'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold flex items-center gap-2">
                    <Clock
                      className="w-4 h-4 shrink-0"
                      style={{ color: urgency === 'Routine' ? primaryColor : '#64748B' }}
                    />
                    <span>Routine</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Standard repair (within 3 days)</p>
                </button>

                <button
                  type="button"
                  onClick={() => setUrgency('Urgent')}
                  className={`min-h-[64px] p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                    urgency === 'Urgent'
                      ? 'border-amber-600 bg-amber-50 text-amber-950'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold flex items-center gap-2">
                    <ShieldAlert
                      className={`w-4 h-4 shrink-0 ${
                        urgency === 'Urgent' ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    />
                    <span>Urgent</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Active leak, power/heat loss (4h SLA)
                  </p>
                </button>
              </div>
            </section>

            {/* Step 4: Description, Camera Photo & Optional Contact */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <label
                  htmlFor="portal-description"
                  className="block text-sm font-semibold text-slate-900 mb-1.5"
                >
                  3. Describe the problem <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="portal-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell us what is happening (e.g., boiler displaying F22 fault code, radiator cold, dripping tap)..."
                  required
                  maxLength={2000}
                  className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 resize-y"
                />
              </div>

              {/* Camera Photo Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Add a photo (optional — helps engineers bring the right parts)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                {photoThumbnail ? (
                  <div className="relative inline-block rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={photoThumbnail}
                      alt="Uploaded fault preview"
                      className="h-36 w-auto max-w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoThumbnail('')}
                      className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition cursor-pointer"
                      title="Remove photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isCompressingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-12 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    {isCompressingPhoto ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Optimizing photo...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 text-slate-500" />
                        <span>Take Photo or Choose Image</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Optional Reporter Name & Email */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="portal-reporter-name"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Your Name (optional)
                  </label>
                  <input
                    id="portal-reporter-name"
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="e.g., Alex Morgan"
                    maxLength={120}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2"
                  />
                </div>
                <div>
                  <label
                    htmlFor="portal-reporter-email"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Email for Updates (optional)
                  </label>
                  <input
                    id="portal-reporter-email"
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="name@organization.org"
                    maxLength={200}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2"
                  />
                </div>
              </div>
            </section>

            {/* Validation / Submission Error */}
            {formError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            {/* Primary Branded Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              style={{ backgroundColor: primaryColor, color: headerTextColor }}
              className="w-full h-13 rounded-xl font-semibold text-base flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Logging Fault Report...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Maintenance Request</span>
                </>
              )}
            </button>
          </form>
        )}
      </main>

      {/* Quiet White-Labeled Footer */}
      <footer className="py-5 px-4 text-center text-xs text-slate-500">
        {branding.companyName} · Maintenance Reporting Desk
      </footer>
    </div>
  );
};
