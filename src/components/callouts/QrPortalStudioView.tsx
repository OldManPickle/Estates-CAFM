import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { AssetItem, CalloutRecord } from '../../types';
import {
  PortalRouteParams,
  PublicAssetActiveTicketAlert,
  PublicQrAssetCard,
  PublicReactiveReport,
  QrStickerScope,
  StickerPrintItem,
  TenantBrandingSettings,
} from '../../types/tenantPortal';
import {
  BRAND_COLOR_PRESETS,
  buildAssetPortalUrl,
  buildCompanyPortalUrl,
  buildLocationPortalUrl,
  getContrastingTextColor,
  isSafeLogoUrl,
  isValidHexColor,
  isValidPortalSlug,
  normalizePortalSlug,
  publishPublicQrAssetCard,
  saveTenantBranding,
} from '../../services/tenantPortalService';
import {
  generateQrDataUrl,
  renderBrandedPortalStickerPng,
} from '../../utils/qrCodeGenerator';
import { BrandedPublicPortalPage } from '../portal/BrandedPublicPortalPage';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { sanitizeDocId } from '../../utils/storage';

interface QrPortalStudioViewProps {
  tenantId: string;
  branding: TenantBrandingSettings;
  onBrandingSaved: (next: TenantBrandingSettings) => void;
  assets: AssetItem[];
  buildings: string[];
  callouts: CalloutRecord[];
  publicReports: PublicReactiveReport[];
  isAdmin: boolean;
  isDemoMode?: boolean;
  currentUserLabel?: string;
  initialAssetId?: string | null;
  onPublicReportSubmitted?: (report: PublicReactiveReport) => void;
}

const LOCATION_ZONE_PRESETS = [
  'Main Reception Desk',
  'Ground Floor Kitchen',
  'Level 1 Washrooms',
  'Basement Plant Room',
  'North Corridor',
  'Loading Bay & Service Entrance',
];

export const QrPortalStudioView: React.FC<QrPortalStudioViewProps> = ({
  tenantId,
  branding,
  onBrandingSaved,
  assets,
  buildings,
  callouts,
  publicReports,
  isAdmin,
  isDemoMode = false,
  currentUserLabel,
  initialAssetId,
  onPublicReportSubmitted,
}) => {
  // Branding Editor Form State
  const [draftCompanyName, setDraftCompanyName] = useState(branding.companyName);
  const [draftSlug, setDraftSlug] = useState(branding.tenantSlug);
  const [draftPrimaryColor, setDraftPrimaryColor] = useState(branding.primaryColor);
  const [draftLogoUrl, setDraftLogoUrl] = useState(branding.logoUrl);
  const [draftWelcome, setDraftWelcome] = useState(branding.welcomeMessage);
  const [draftEmergency, setDraftEmergency] = useState(branding.emergencyBannerText);
  const [draftSites, setDraftSites] = useState<string[]>(branding.sites);
  const [newSiteInput, setNewSiteInput] = useState('');
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);

  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // QR Generator Scope & Inputs
  const [qrScope, setQrScope] = useState<QrStickerScope>(initialAssetId ? 'asset' : 'asset');
  const [selectedSite, setSelectedSite] = useState<string>(
    buildings[0] || branding.sites[0] || ''
  );
  const [locationRoom, setLocationRoom] = useState<string>('Main Reception Desk');
  const [assetSearch, setAssetSearch] = useState<string>('');
  const [selectedAssetId, setSelectedAssetId] = useState<string>(initialAssetId || '');

  // Rendered QR data URLs & Print Queue
  const [activeQrDataUrl, setActiveQrDataUrl] = useState<string>('');
  const [printQueue, setPrintQueue] = useState<StickerPrintItem[]>([]);
  const [queueQrMap, setQueueQrMap] = useState<Record<string, string>>({});
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);

  // Live Customer Page Preview Overlay
  const [livePreviewRoute, setLivePreviewRoute] = useState<PortalRouteParams | null>(null);
  useBodyScrollLock(Boolean(livePreviewRoute));

  // Sync draft form when company or saved branding updates
  useEffect(() => {
    setDraftCompanyName(branding.companyName);
    setDraftSlug(branding.tenantSlug);
    setDraftPrimaryColor(branding.primaryColor);
    setDraftLogoUrl(branding.logoUrl);
    setDraftWelcome(branding.welcomeMessage);
    setDraftEmergency(branding.emergencyBannerText);
    setDraftSites(branding.sites);
    setLogoPreviewFailed(false);
  }, [branding]);

  useEffect(() => {
    if (initialAssetId) {
      setQrScope('asset');
      setSelectedAssetId(initialAssetId);
    }
  }, [initialAssetId]);

  const physicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent),
    [assets]
  );

  useEffect(() => {
    if (!selectedAssetId && physicalAssets.length > 0) {
      setSelectedAssetId(physicalAssets[0].id);
    } else if (
      selectedAssetId &&
      physicalAssets.length > 0 &&
      !physicalAssets.some((a) => a.id === selectedAssetId)
    ) {
      setSelectedAssetId(physicalAssets[0].id);
    }
  }, [physicalAssets, selectedAssetId]);

  useEffect(() => {
    const mergedSites = Array.from(new Set([...draftSites, ...buildings])).filter(Boolean);
    if (!selectedSite && mergedSites.length > 0) {
      setSelectedSite(mergedSites[0]);
    }
  }, [draftSites, buildings, selectedSite]);

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    if (!q) return physicalAssets.slice(0, 60);
    return physicalAssets
      .filter(
        (a) =>
          a.assetCode.toLowerCase().includes(q) ||
          a.assetDescription.toLowerCase().includes(q) ||
          a.building.toLowerCase().includes(q) ||
          (a.location || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [physicalAssets, assetSearch]);

  const selectedAsset = useMemo(
    () => physicalAssets.find((a) => a.id === selectedAssetId) || physicalAssets[0] || null,
    [physicalAssets, selectedAssetId]
  );

  // Live preview branding object reflecting current editor inputs
  const effectiveBranding: TenantBrandingSettings = useMemo(() => {
    const cleanSlug = normalizePortalSlug(draftSlug) || branding.tenantSlug;
    return {
      ...branding,
      companyName: draftCompanyName.trim() || branding.companyName,
      tenantSlug: isValidPortalSlug(cleanSlug) ? cleanSlug : branding.tenantSlug,
      primaryColor: isValidHexColor(draftPrimaryColor)
        ? draftPrimaryColor.toUpperCase()
        : branding.primaryColor,
      logoUrl: isSafeLogoUrl(draftLogoUrl) ? draftLogoUrl.trim() : '',
      welcomeMessage: draftWelcome,
      emergencyBannerText: draftEmergency,
      sites: draftSites,
    };
  }, [
    branding,
    draftCompanyName,
    draftSlug,
    draftPrimaryColor,
    draftLogoUrl,
    draftWelcome,
    draftEmergency,
    draftSites,
  ]);

  const companyPortalUrl = useMemo(
    () => buildCompanyPortalUrl(effectiveBranding.tenantSlug),
    [effectiveBranding.tenantSlug]
  );

  // Current Sticker Configuration based on selected QR scope
  const activeStickerItem: StickerPrintItem = useMemo(() => {
    if (qrScope === 'company') {
      return {
        id: `company-${effectiveBranding.tenantSlug}`,
        scope: 'company',
        url: companyPortalUrl,
        primaryLabel: effectiveBranding.companyName,
        secondaryLabel: 'General Estates Maintenance & Fault Reporting Desk',
      };
    }

    if (qrScope === 'location') {
      const siteVal = selectedSite.trim() || effectiveBranding.sites[0] || 'Main Site';
      const roomVal = locationRoom.trim() || 'General Area';
      return {
        id: `loc-${sanitizeDocId(`${siteVal}-${roomVal}`)}`,
        scope: 'location',
        url: buildLocationPortalUrl(effectiveBranding.tenantSlug, siteVal, roomVal),
        primaryLabel: roomVal,
        secondaryLabel: `${siteVal} · Building / Zone Fault Reporting`,
        siteName: siteVal,
        locationName: roomVal,
      };
    }

    // Asset scope
    if (selectedAsset) {
      return {
        id: `asset-${sanitizeDocId(selectedAsset.id)}`,
        scope: 'asset',
        url: buildAssetPortalUrl(effectiveBranding.tenantSlug, selectedAsset.id),
        primaryLabel: `${selectedAsset.assetCode} • ${selectedAsset.location || selectedAsset.building}`,
        secondaryLabel: `${selectedAsset.assetDescription} (${selectedAsset.building})`,
        assetCode: selectedAsset.assetCode,
        assetId: selectedAsset.id,
        siteName: selectedAsset.building,
        locationName: selectedAsset.location,
      };
    }

    return {
      id: `company-fallback-${effectiveBranding.tenantSlug}`,
      scope: 'company',
      url: companyPortalUrl,
      primaryLabel: effectiveBranding.companyName,
      secondaryLabel: 'Select an asset or add buildings to generate equipment QR stickers',
    };
  }, [qrScope, effectiveBranding, companyPortalUrl, selectedSite, locationRoom, selectedAsset]);

  // Render live client-side QR code immediately whenever the URL changes
  useEffect(() => {
    let mounted = true;
    generateQrDataUrl(activeStickerItem.url, 320).then((dataUrl) => {
      if (mounted) setActiveQrDataUrl(dataUrl);
    });
    return () => {
      mounted = false;
    };
  }, [activeStickerItem.url]);

  const attemptedQueueQrIdsRef = useRef<Set<string>>(new Set());

  // Render QR codes for queued stickers
  useEffect(() => {
    let mounted = true;
    const renderMissing = async () => {
      const next: Record<string, string> = {};
      for (const item of printQueue) {
        if (!attemptedQueueQrIdsRef.current.has(item.id)) {
          attemptedQueueQrIdsRef.current.add(item.id);
          const dataUrl = await generateQrDataUrl(item.url, 260);
          if (dataUrl) {
            next[item.id] = dataUrl;
          }
        }
      }
      if (mounted && Object.keys(next).length > 0) {
        setQueueQrMap((prev) => ({ ...prev, ...next }));
      }
    };
    void renderMissing();
    return () => {
      mounted = false;
    };
  }, [printQueue]);

  // Publish zero-PII public asset card automatically when user selects an asset for QR generation
  useEffect(() => {
    if (qrScope === 'asset' && selectedAsset && !isDemoMode) {
      publishPublicQrAssetCard(tenantId, selectedAsset, true).catch(() => {
        // non-blocking background sync
      });
    }
  }, [qrScope, selectedAsset, tenantId, isDemoMode]);

  const handleCopyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback(null);
    setIsSavingBranding(true);
    try {
      const { settings, syncedToCloud } = await saveTenantBranding(effectiveBranding, {
        previousSlug: branding.tenantSlug,
        updatedBy: currentUserLabel,
        syncToCloud: !isDemoMode && isAdmin,
      });
      onBrandingSaved(settings);
      setSaveFeedback({
        type: 'success',
        message: syncedToCloud
          ? `Saved & published live at /?portal=${settings.tenantSlug}`
          : `Saved locally for preview at /?portal=${settings.tenantSlug}`,
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to save branding settings.',
      });
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleAddSite = () => {
    const clean = newSiteInput.trim();
    if (!clean) return;
    if (!draftSites.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setDraftSites((prev) => [...prev, clean].slice(0, 100));
    }
    setNewSiteInput('');
  };

  const handleSyncSitesFromAssets = () => {
    const merged = Array.from(new Set([...draftSites, ...buildings]))
      .filter((s) => s && s.toLowerCase() !== 'unassigned')
      .sort((a, b) => a.localeCompare(b));
    setDraftSites(merged.slice(0, 100));
  };

  const handleDownloadActivePng = async () => {
    setIsDownloadingPng(true);
    try {
      if (qrScope === 'asset' && selectedAsset) {
        await publishPublicQrAssetCard(tenantId, selectedAsset, !isDemoMode);
      }
      const scopeLabel =
        activeStickerItem.scope === 'asset'
          ? 'Asset Fault Reporting QR'
          : activeStickerItem.scope === 'location'
          ? 'Location Fault Reporting QR'
          : 'Company Maintenance Portal QR';
      const dataUrl = await renderBrandedPortalStickerPng({
        companyName: effectiveBranding.companyName,
        primaryColor: effectiveBranding.primaryColor,
        logoUrl: effectiveBranding.logoUrl,
        qrUrl: activeStickerItem.url,
        primaryLabel: activeStickerItem.primaryLabel,
        secondaryLabel: activeStickerItem.secondaryLabel,
        scopeLabel,
        footerCta: 'Scan to Report a Fault or Breakdown',
      });
      if (!dataUrl) return;
      const link = document.createElement('a');
      link.href = dataUrl;
      const fileSlug = sanitizeDocId(
        activeStickerItem.assetCode || activeStickerItem.locationName || effectiveBranding.tenantSlug
      );
      link.download = `QR_Sticker_${fileSlug}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleAddCurrentToPrintSheet = () => {
    if (qrScope === 'asset' && selectedAsset) {
      publishPublicQrAssetCard(tenantId, selectedAsset, !isDemoMode).catch(() => {});
    }
    setPrintQueue((prev) => {
      if (prev.some((item) => item.id === activeStickerItem.id)) return prev;
      return [...prev, activeStickerItem];
    });
  };

  const handlePrintStickerSheet = () => {
    if (qrScope === 'asset' && selectedAsset) {
      publishPublicQrAssetCard(tenantId, selectedAsset, !isDemoMode).catch(() => {});
    }
    window.print();
  };

  const handleOpenLivePreview = (mode: 'company' | 'current') => {
    if (mode === 'company') {
      setLivePreviewRoute({ portal: effectiveBranding.tenantSlug });
      return;
    }
    if (qrScope === 'asset' && selectedAsset) {
      publishPublicQrAssetCard(tenantId, selectedAsset, !isDemoMode).catch(() => {});
      setLivePreviewRoute({
        portal: effectiveBranding.tenantSlug,
        asset: selectedAsset.id,
      });
    } else if (qrScope === 'location') {
      setLivePreviewRoute({
        portal: effectiveBranding.tenantSlug,
        site: selectedSite || effectiveBranding.sites[0] || 'Main Site',
        loc: locationRoom || 'General Area',
      });
    } else {
      setLivePreviewRoute({ portal: effectiveBranding.tenantSlug });
    }
  };

  // Compute live preview asset & active ticket alert for the in-app Live Customer Page preview
  const previewAssetCard: PublicQrAssetCard | null = useMemo(() => {
    if (!livePreviewRoute?.asset || !selectedAsset || selectedAsset.id !== livePreviewRoute.asset) {
      return null;
    }
    return {
      assetId: sanitizeDocId(selectedAsset.id),
      tenantId,
      assetCode: selectedAsset.assetCode,
      assetDescription: selectedAsset.assetDescription,
      building: selectedAsset.building,
      location: selectedAsset.location || '',
      assetSystem: selectedAsset.assetSystem,
      updatedAt: new Date().toISOString(),
    };
  }, [livePreviewRoute, selectedAsset, tenantId]);

  const previewActiveTicketAlert: PublicAssetActiveTicketAlert | null = useMemo(() => {
    if (!previewAssetCard) return null;
    const openReport = publicReports.find(
      (r) =>
        r.status !== 'closed' &&
        (r.assetId === previewAssetCard.assetId ||
          r.assetCode?.toLowerCase() === previewAssetCard.assetCode.toLowerCase())
    );
    if (openReport) {
      return {
        assetId: previewAssetCard.assetId,
        tenantId,
        referenceNumber: openReport.referenceNumber,
        status: openReport.status === 'ongoing' ? 'ongoing' : 'active',
        category: openReport.category,
        summary: openReport.description.slice(0, 240),
        createdAt: openReport.createdAt,
        updatedAt: openReport.updatedAt,
      };
    }
    const openCallout = callouts.find(
      (c) =>
        c.status !== 'closed' &&
        !c.isResolved &&
        (sanitizeDocId(c.assetId) === previewAssetCard.assetId ||
          c.assetCode.toLowerCase() === previewAssetCard.assetCode.toLowerCase())
    );
    if (openCallout) {
      return {
        assetId: previewAssetCard.assetId,
        tenantId,
        referenceNumber: openCallout.referenceNumber,
        status: openCallout.status === 'ongoing' ? 'ongoing' : 'active',
        category: openCallout.tradeCategory || 'Reactive Maintenance',
        summary: openCallout.defectDescription.slice(0, 240),
        createdAt: openCallout.calloutDateTime,
        updatedAt: openCallout.updatedAt || openCallout.calloutDateTime,
      };
    }
    return null;
  }, [previewAssetCard, publicReports, callouts, tenantId]);

  const headerTextColor = getContrastingTextColor(effectiveBranding.primaryColor);
  const companyInitials =
    effectiveBranding.companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'EM';

  const stickersToPrint: StickerPrintItem[] =
    printQueue.length > 0 ? printQueue : [activeStickerItem];

  const availableSiteChoices = useMemo(
    () =>
      Array.from(new Set([...draftSites, ...buildings]))
        .filter((s) => s && s.toLowerCase() !== 'unassigned')
        .sort((a, b) => a.localeCompare(b)),
    [draftSites, buildings]
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Live Customer Portal Preview Overlay */}
      {livePreviewRoute && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs overflow-y-auto no-print">
          <BrandedPublicPortalPage
            routeParams={livePreviewRoute}
            previewBrandingOverride={effectiveBranding}
            previewAssetOverride={livePreviewRoute.asset ? previewAssetCard : null}
            previewActiveAlertOverride={livePreviewRoute.asset ? previewActiveTicketAlert : null}
            onExitPreview={() => setLivePreviewRoute(null)}
            onReportSubmitted={onPublicReportSubmitted}
          />
        </div>
      )}

      {/* Main Two-Column Studio Workspace (hidden when printing sticker sheet) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start no-print">
        {/* LEFT COLUMN: Company Portal Link & White-Label Branding Editor */}
        <form
          onSubmit={handleSaveBranding}
          className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Company Portal Link &amp; Branding</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Configure your white-labeled public fault reporting page for tenants, staff, and visitors.
              </p>
            </div>
          </div>

          {/* Dedicated Customer Portal Link Box */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                Dedicated Company Portal URL
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Zero-Login Public Route
              </span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-800 dark:text-slate-200 truncate">
              {companyPortalUrl}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyText('company-url', companyPortalUrl)}
                className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'company-url' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Portal Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Copy Customer Portal Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleOpenLivePreview('company')}
                className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Live Customer Page</span>
              </button>
            </div>
          </div>

          {/* Editable Branding Fields */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={draftCompanyName}
                  onChange={(e) => setDraftCompanyName(e.target.value)}
                  maxLength={128}
                  required
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Portal URL Slug
                </label>
                <input
                  type="text"
                  value={draftSlug}
                  onChange={(e) => setDraftSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  onBlur={() => setDraftSlug(normalizePortalSlug(draftSlug))}
                  maxLength={64}
                  required
                  placeholder="e.g., acme-towers"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                />
              </div>
            </div>

            {/* Brand Primary Color Picker + Swatches */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Primary Brand Color
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative flex items-center gap-2 h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 cursor-pointer">
                  <input
                    type="color"
                    value={isValidHexColor(draftPrimaryColor) ? draftPrimaryColor : '#0F766E'}
                    onChange={(e) => setDraftPrimaryColor(e.target.value.toUpperCase())}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draftPrimaryColor}
                    onChange={(e) => setDraftPrimaryColor(e.target.value.toUpperCase())}
                    maxLength={7}
                    className="w-20 bg-transparent text-xs font-mono font-semibold text-slate-900 dark:text-white focus:outline-none"
                  />
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {BRAND_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setDraftPrimaryColor(preset.hex)}
                      title={`${preset.label} (${preset.hex})`}
                      style={{ backgroundColor: preset.hex }}
                      className={`w-7 h-7 rounded-lg transition cursor-pointer ${
                        draftPrimaryColor.toUpperCase() === preset.hex
                          ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Company Logo URL */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Company Logo URL (optional)
              </label>
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center p-1 shrink-0">
                  {draftLogoUrl && isSafeLogoUrl(draftLogoUrl) && !logoPreviewFailed ? (
                    <img
                      src={draftLogoUrl}
                      alt="Logo preview"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoPreviewFailed(true)}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <input
                  type="text"
                  value={draftLogoUrl}
                  onChange={(e) => {
                    setDraftLogoUrl(e.target.value);
                    setLogoPreviewFailed(false);
                  }}
                  placeholder="https://example.com/company-logo.png"
                  maxLength={1024}
                  className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                />
              </div>
            </div>

            {/* Welcome Message */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Portal Welcome Message
              </label>
              <textarea
                rows={2}
                value={draftWelcome}
                onChange={(e) => setDraftWelcome(e.target.value)}
                maxLength={500}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 resize-y"
              />
            </div>

            {/* Emergency Banner Text */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Emergency Safety Banner Text
              </label>
              <textarea
                rows={2}
                value={draftEmergency}
                onChange={(e) => setDraftEmergency(e.target.value)}
                maxLength={500}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 resize-y"
              />
            </div>

            {/* Company Sites List for General QR Dropdown */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Portal Sites / Buildings ({draftSites.length})
                </label>
                {buildings.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSyncSitesFromAssets}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Sync from Asset Register</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSiteInput}
                  onChange={(e) => setNewSiteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSite();
                    }
                  }}
                  placeholder="Add a building or site..."
                  className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={handleAddSite}
                  className="h-9 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
              {draftSites.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                  {draftSites.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                    >
                      <span>{s}</span>
                      <button
                        type="button"
                        onClick={() => setDraftSites((prev) => prev.filter((item) => item !== s))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title={`Remove ${s}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {saveFeedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
                saveFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              {saveFeedback.message}
            </div>
          )}

          <div className="pt-1 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {!isAdmin && !isDemoMode
                ? 'Company Admin required to publish cloud branding'
                : 'Applies immediately to all QR stickers & links'}
            </span>
            <button
              type="submit"
              disabled={isSavingBranding}
              className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isSavingBranding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Branding</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* RIGHT COLUMN: Client-Side QR Code Studio & Printable Sticker Designer */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>QR Code Generator &amp; Sticker Studio</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Generate instant client-side QR stickers for reception desks, rooms, or critical plant assets.
                </p>
              </div>

              {/* 3 QR Scope Selector */}
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
                <button
                  type="button"
                  onClick={() => setQrScope('company')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    qrScope === 'company'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Company-Wide
                </button>
                <button
                  type="button"
                  onClick={() => setQrScope('location')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    qrScope === 'location'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Building / Zone
                </button>
                <button
                  type="button"
                  onClick={() => setQrScope('asset')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    qrScope === 'asset'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Asset-Specific
                </button>
              </div>
            </div>

            {/* Scope-Specific Configuration Controls */}
            {qrScope === 'company' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-3">
                <Building2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    General Company Helpdesk Sticker
                  </p>
                  <p className="mt-0.5">
                    Ideal for reception desks, noticeboards, and intranet links. Occupants pick their building from your company&apos;s site list.
                  </p>
                </div>
              </div>
            )}

            {qrScope === 'location' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Building / Site
                    </label>
                    {availableSiteChoices.length > 0 ? (
                      <select
                        value={selectedSite}
                        onChange={(e) => setSelectedSite(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
                      >
                        {availableSiteChoices.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={selectedSite}
                        onChange={(e) => setSelectedSite(e.target.value)}
                        placeholder="e.g., Main Building"
                        className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Room / Zone Name
                    </label>
                    <input
                      type="text"
                      value={locationRoom}
                      onChange={(e) => setLocationRoom(e.target.value)}
                      placeholder="e.g., Level 2 Kitchen, Washroom B"
                      className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                    Quick zones:
                  </span>
                  {LOCATION_ZONE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLocationRoom(preset)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {qrScope === 'asset' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5 relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={assetSearch}
                      onChange={(e) => setAssetSearch(e.target.value)}
                      placeholder="Search code, boiler, lift, building..."
                      className="w-full h-10 pl-8 pr-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-7">
                    <select
                      value={selectedAsset?.id || ''}
                      onChange={(e) => setSelectedAssetId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
                    >
                      {filteredAssets.length === 0 ? (
                        <option value="">No matching assets in this company</option>
                      ) : (
                        filteredAssets.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.assetCode} — {a.assetDescription} ({a.building})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Printable Sticker Live Preview Card (always crisp white paper surface) */}
            <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-950/70 p-4 sm:p-6 border border-slate-200 dark:border-slate-800">
              <div className="max-w-lg mx-auto bg-white rounded-xl border-2 border-slate-900 shadow-sm overflow-hidden">
                {/* Branded Sticker Header */}
                <div
                  style={{
                    backgroundColor: effectiveBranding.primaryColor,
                    color: headerTextColor,
                  }}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {effectiveBranding.logoUrl && !logoPreviewFailed ? (
                      <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
                        <img
                          src={effectiveBranding.logoUrl}
                          alt={effectiveBranding.companyName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border"
                        style={{
                          backgroundColor:
                            headerTextColor === '#FFFFFF'
                              ? 'rgba(255,255,255,0.18)'
                              : 'rgba(15,23,42,0.08)',
                          borderColor:
                            headerTextColor === '#FFFFFF'
                              ? 'rgba(255,255,255,0.3)'
                              : 'rgba(15,23,42,0.16)',
                        }}
                      >
                        {companyInitials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-sm leading-tight truncate">
                        {effectiveBranding.companyName}
                      </div>
                      <div className="text-[10px] font-medium opacity-85 truncate">
                        {activeStickerItem.scope === 'asset'
                          ? 'Asset Fault Reporting Tag'
                          : activeStickerItem.scope === 'location'
                          ? 'Location Fault Reporting Tag'
                          : 'Company Maintenance Portal'}
                      </div>
                    </div>
                  </div>
                  <Wrench className="w-4 h-4 shrink-0 opacity-85" />
                </div>

                {/* Sticker Main Body */}
                <div className="p-4 sm:p-5 flex items-center justify-between gap-4 bg-white">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        {activeStickerItem.scope === 'asset'
                          ? 'Asset Tag & Location'
                          : activeStickerItem.scope === 'location'
                          ? 'Location / Zone'
                          : 'Reporting Desk'}
                      </span>
                      <p className="text-base font-bold font-mono text-slate-950 leading-snug break-words mt-0.5">
                        {activeStickerItem.primaryLabel}
                      </p>
                    </div>
                    <p className="text-xs font-medium text-slate-600 leading-relaxed line-clamp-2">
                      {activeStickerItem.secondaryLabel}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      /?portal={effectiveBranding.tenantSlug}
                      {activeStickerItem.assetId
                        ? `&asset=${activeStickerItem.assetId}`
                        : activeStickerItem.siteName
                        ? `&site=${activeStickerItem.siteName}`
                        : ''}
                    </p>
                  </div>

                  {/* Crisp Client-Side QR Code */}
                  <div className="shrink-0 p-2 bg-white border border-slate-200 rounded-xl">
                    {activeQrDataUrl ? (
                      <img
                        src={activeQrDataUrl}
                        alt={`QR code for ${activeStickerItem.primaryLabel}`}
                        className="w-28 h-28 sm:w-32 sm:h-32 object-contain block"
                      />
                    ) : (
                      <div className="w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center bg-slate-50">
                        <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Sticker CTA Footer */}
                <div className="bg-slate-900 text-white px-4 py-2.5 text-center text-xs font-bold tracking-wide">
                  Scan to Report a Fault or Breakdown
                </div>
              </div>
            </div>

            {/* Sticker Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadActivePng}
                  disabled={isDownloadingPng}
                  className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {isDownloadingPng ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintStickerSheet}
                  className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    Print Sticker Sheet{printQueue.length > 0 ? ` (${printQueue.length})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleAddCurrentToPrintSheet}
                  className="h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <Layers className="w-4 h-4 text-slate-500" />
                  <span>Add to Sheet</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText('active-qr', activeStickerItem.url)}
                  className="h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'active-qr' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenLivePreview('current')}
                  className="h-10 px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 text-xs font-semibold text-teal-800 dark:text-teal-200 inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Test Scan</span>
                </button>
              </div>
            </div>
          </div>

          {/* Batch Print Sticker Sheet Queue */}
          {printQueue.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Print Sheet Queue ({printQueue.length} stickers ready)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click Print Sticker Sheet above to print all queued stickers on an A4 2-column grid.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintQueue([])}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  Clear Queue
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {printQueue.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {item.primaryLabel}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.secondaryLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPrintQueue((prev) => prev.filter((qItem) => qItem.id !== item.id))
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Remove from print sheet"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated @media print Sticker Sheet Container (hidden on screen, shown cleanly when printing) */}
      <div id="qr-portal-print-sheet" className="hidden print:block bg-white">
        <div className="grid grid-cols-2 gap-4">
          {stickersToPrint.map((item) => {
            const qrSrc =
              item.id === activeStickerItem.id
                ? activeQrDataUrl
                : queueQrMap[item.id] || activeQrDataUrl;
            return (
              <div
                key={`print-${item.id}`}
                className="bg-white rounded-xl border-2 border-black overflow-hidden break-inside-avoid"
              >
                <div
                  style={{
                    backgroundColor: effectiveBranding.primaryColor,
                    color: headerTextColor,
                  }}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {effectiveBranding.logoUrl && !logoPreviewFailed ? (
                      <div className="w-7 h-7 rounded bg-white p-0.5 flex items-center justify-center shrink-0">
                        <img
                          src={effectiveBranding.logoUrl}
                          alt={effectiveBranding.companyName}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-7 h-7 rounded flex items-center justify-center font-bold text-xs border border-white/40 shrink-0">
                        {companyInitials}
                      </div>
                    )}
                    <span className="font-bold text-xs truncate">
                      {effectiveBranding.companyName}
                    </span>
                  </div>
                  <span className="text-[9px] font-semibold uppercase opacity-90 shrink-0">
                    {item.scope === 'asset'
                      ? 'Asset QR'
                      : item.scope === 'location'
                      ? 'Location QR'
                      : 'Portal QR'}
                  </span>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-bold font-mono text-black leading-snug break-words">
                      {item.primaryLabel}
                    </p>
                    <p className="text-[11px] text-slate-700 leading-snug line-clamp-2">
                      {item.secondaryLabel}
                    </p>
                  </div>
                  {qrSrc && (
                    <img
                      src={qrSrc}
                      alt={`QR ${item.primaryLabel}`}
                      className="w-24 h-24 object-contain shrink-0 border border-slate-300 rounded p-1"
                    />
                  )}
                </div>

                <div className="bg-slate-900 text-white px-3 py-1.5 text-center text-[10px] font-bold">
                  Scan to Report a Fault or Breakdown
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
