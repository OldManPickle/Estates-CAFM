import React, { useState, useEffect, useMemo } from 'react';
import { AssetItem, CalloutRecord } from '../types';
import {
  PortalRouteParams,
  PublicAssetActiveTicketAlert,
  PublicQrAssetCard,
  PublicReactiveReport,
  TenantBrandingSettings,
} from '../types/tenantPortal';
import {
  buildAssetPortalUrl,
  getContrastingTextColor,
  isSafeLogoUrl,
  publishPublicQrAssetCard,
} from '../services/tenantPortalService';
import {
  generateQrDataUrl,
  renderAssetStickerPng,
  renderBrandedPortalStickerPng,
  getAssetScanUrl,
} from '../utils/qrCodeGenerator';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { BrandedPublicPortalPage } from './portal/BrandedPublicPortalPage';
import { sanitizeDocId } from '../utils/storage';
import {
  X,
  Printer,
  Download,
  QrCode,
  Check,
  Copy,
  ExternalLink,
  Sparkles,
  Info,
  Search,
  Eye,
  Sliders,
  ShieldCheck,
} from 'lucide-react';

interface QRStickerModalProps {
  assets: AssetItem[];
  isOpen: boolean;
  onClose: () => void;
  onViewPassport?: (asset: AssetItem) => void;
  branding?: TenantBrandingSettings;
  tenantId?: string;
  isDemoMode?: boolean;
  callouts?: CalloutRecord[];
  publicReports?: PublicReactiveReport[];
  onOpenQrStudioForAsset?: (asset: AssetItem) => void;
  onPublicReportSubmitted?: (report: PublicReactiveReport) => void;
}

type StickerMode = 'fault_portal' | 'asset_passport';

export const QRStickerModal: React.FC<QRStickerModalProps> = ({
  assets,
  isOpen,
  onClose,
  onViewPassport,
  branding,
  tenantId,
  isDemoMode = false,
  callouts = [],
  publicReports = [],
  onOpenQrStudioForAsset,
  onPublicReportSubmitted,
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stickerMode, setStickerMode] = useState<StickerMode>(
    branding ? 'fault_portal' : 'asset_passport'
  );
  const [stickerFormat, setStickerFormat] = useState<'standard' | 'compact'>('standard');
  const [logoFailed, setLogoFailed] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<AssetItem | null>(null);

  useEffect(() => {
    setLogoFailed(false);
  }, [branding?.logoUrl]);

  const effectiveBranding = branding;
  const headerBg = effectiveBranding?.primaryColor || '#0F766E';
  const headerText = getContrastingTextColor(headerBg);
  const hasSafeLogo = Boolean(
    effectiveBranding?.logoUrl && isSafeLogoUrl(effectiveBranding.logoUrl) && !logoFailed
  );

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return assets;
    const q = searchQuery.toLowerCase();
    return assets.filter(
      (a) =>
        a.assetCode.toLowerCase().includes(q) ||
        a.assetDescription.toLowerCase().includes(q) ||
        a.building.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
    );
  }, [assets, searchQuery]);

  const getUrlForAsset = (asset: AssetItem): string => {
    if (stickerMode === 'fault_portal' && effectiveBranding) {
      return buildAssetPortalUrl(effectiveBranding.tenantSlug, asset.id);
    }
    return getAssetScanUrl(asset.id);
  };

  useEffect(() => {
    if (!isOpen || assets.length === 0) return;

    let isMounted = true;

    const generateAll = async () => {
      const map: Record<string, string> = {};
      for (const asset of assets) {
        const url =
          stickerMode === 'fault_portal' && effectiveBranding
            ? buildAssetPortalUrl(effectiveBranding.tenantSlug, asset.id)
            : getAssetScanUrl(asset.id);
        map[asset.id] = await generateQrDataUrl(url, 280);
      }
      if (isMounted) {
        setQrMap(map);
      }

      // Publish zero-PII public asset cards so scanning the QR immediately auto-fills context
      if (stickerMode === 'fault_portal' && tenantId) {
        const batchToPublish = assets.slice(0, 12);
        for (const asset of batchToPublish) {
          publishPublicQrAssetCard(tenantId, asset, !isDemoMode).catch(() => {
            // Non-blocking sync; local cache already updated
          });
        }
      }
    };

    generateAll();

    return () => {
      isMounted = false;
    };
  }, [isOpen, assets, stickerMode, effectiveBranding?.tenantSlug, tenantId, isDemoMode]);

  if (!isOpen || assets.length === 0) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSinglePng = async (asset: AssetItem) => {
    let dataUrl = '';
    if (stickerMode === 'fault_portal' && effectiveBranding) {
      dataUrl = await renderBrandedPortalStickerPng({
        companyName: effectiveBranding.companyName,
        logoUrl: effectiveBranding.logoUrl,
        primaryColor: effectiveBranding.primaryColor,
        scopeLabel: 'ASSET FAULT QR',
        primaryLabel: `${asset.assetDescription || asset.assetCode} — ${asset.assetCode}`,
        secondaryLabel: `${asset.building} • ${asset.location || 'Main Area'}`,
        qrUrl: buildAssetPortalUrl(effectiveBranding.tenantSlug, asset.id),
      });
    } else {
      dataUrl = await renderAssetStickerPng(asset);
    }
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const suffix = stickerMode === 'fault_portal' ? 'Portal_QR' : 'Passport_QR';
    link.download = `${suffix}_${asset.assetCode || asset.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLink = (asset: AssetItem) => {
    const url = getUrlForAsset(asset);
    navigator.clipboard.writeText(url).catch(() => {
      // ignore clipboard errors
    });
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Build preview route + active ticket alert for the live customer portal preview overlay
  const previewContext = (() => {
    if (!previewAsset || !effectiveBranding) return null;
    const resolvedTenantId = tenantId || effectiveBranding.tenantId;
    const routeParams: PortalRouteParams = {
      portal: effectiveBranding.tenantSlug,
      asset: previewAsset.id,
    };
    const assetCard: PublicQrAssetCard = {
      assetId: sanitizeDocId(previewAsset.id),
      tenantId: resolvedTenantId,
      assetCode: previewAsset.assetCode,
      assetDescription: previewAsset.assetDescription,
      building: previewAsset.building,
      location: previewAsset.location || '',
      assetSystem: previewAsset.assetSystem,
      updatedAt: new Date().toISOString(),
    };
    const matchingOpenReport = publicReports.find(
      (r) =>
        r.status !== 'closed' &&
        (r.assetId === previewAsset.id ||
          (r.assetCode && r.assetCode.toLowerCase() === previewAsset.assetCode.toLowerCase()))
    );
    const matchingOpenCallout = callouts.find(
      (c) =>
        c.status !== 'closed' &&
        (c.assetId === previewAsset.id ||
          c.assetCode.toLowerCase() === previewAsset.assetCode.toLowerCase())
    );
    let activeAlert: PublicAssetActiveTicketAlert | null = null;
    if (matchingOpenReport) {
      activeAlert = {
        assetId: sanitizeDocId(previewAsset.id),
        tenantId: resolvedTenantId,
        referenceNumber: matchingOpenReport.referenceNumber,
        status: matchingOpenReport.status === 'ongoing' ? 'ongoing' : 'active',
        category: matchingOpenReport.category,
        summary: matchingOpenReport.description,
        createdAt: matchingOpenReport.createdAt,
        updatedAt: matchingOpenReport.updatedAt,
      };
    } else if (matchingOpenCallout) {
      activeAlert = {
        assetId: sanitizeDocId(previewAsset.id),
        tenantId: resolvedTenantId,
        referenceNumber: matchingOpenCallout.referenceNumber,
        status: matchingOpenCallout.status === 'ongoing' ? 'ongoing' : 'active',
        category: matchingOpenCallout.tradeCategory || 'Reactive',
        summary: matchingOpenCallout.defectDescription,
        createdAt: matchingOpenCallout.calloutDateTime,
        updatedAt: matchingOpenCallout.updatedAt || matchingOpenCallout.calloutDateTime,
      };
    }
    return { routeParams, assetCard, activeAlert };
  })();

  const companyMonogram = (effectiveBranding?.companyName || BRAND_NAME)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] animate-fadeIn print:p-0 print:bg-white print:static"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-4xl h-full flex flex-col overflow-hidden animate-drawer-slide-in print:border-none print:shadow-none print:max-h-none print:max-w-none print:w-full print:h-auto print:rounded-none print:bg-white"
        >
          {/* Modal Header (Hidden on Print) */}
          <div
            className="px-5 py-4 flex items-center justify-between gap-3 border-b border-black/15 shrink-0 print:hidden"
            style={
              stickerMode === 'fault_portal' && effectiveBranding
                ? { backgroundColor: headerBg, color: headerText }
                : { backgroundColor: '#1E3A8A', color: '#FFFFFF' }
            }
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center border border-black/10 shadow-inner p-1 shrink-0 overflow-hidden">
                {stickerMode === 'fault_portal' && effectiveBranding ? (
                  hasSafeLogo ? (
                    <img
                      src={effectiveBranding.logoUrl}
                      alt={effectiveBranding.companyName}
                      onError={() => setLogoFailed(true)}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span
                      className="text-xs font-black"
                      style={{ color: headerBg }}
                    >
                      {companyMonogram || 'QR'}
                    </span>
                  )
                ) : (
                  <img
                    src={BRAND_ICON_SRC}
                    alt={BRAND_NAME}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black tracking-widest uppercase bg-black/20 px-2 py-0.5 rounded">
                    {stickerMode === 'fault_portal' && effectiveBranding
                      ? effectiveBranding.companyName
                      : 'ESTATES CAFM'}
                  </span>
                  <span className="text-[10px] font-bold opacity-85">
                    {assets.length === 1
                      ? '1 Asset QR Sticker'
                      : `${assets.length} Asset QR Stickers`}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight mt-0.5 truncate">
                  {stickerMode === 'fault_portal'
                    ? 'Branded Fault Reporting QR Stickers'
                    : 'Engineer Asset Passport QR Tags'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenQrStudioForAsset && assets.length === 1 && (
                <button
                  type="button"
                  onClick={() => onOpenQrStudioForAsset(assets[0])}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded-lg text-xs font-bold transition border border-white/25 cursor-pointer"
                  title="Open full QR Portals & Stickers Studio"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Open QR Studio</span>
                </button>
              )}

              <button
                type="button"
                id="btn-print-qr-stickers"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white text-slate-900 hover:bg-slate-100 rounded-lg text-xs font-black transition cursor-pointer shadow-xs uppercase tracking-wider"
              >
                <Printer className="w-4 h-4" />
                <span>Print Sheet</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 hover:bg-white/15 rounded-lg transition cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Modal Controls & Toolbar (Hidden on Print) */}
          <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-slate-700 dark:text-slate-300 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              {effectiveBranding && (
                <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setStickerMode('fault_portal')}
                    className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer inline-flex items-center gap-1.5 ${
                      stickerMode === 'fault_portal'
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Fault Reporting QR (Public)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStickerMode('asset_passport')}
                    className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer inline-flex items-center gap-1.5 ${
                      stickerMode === 'asset_passport'
                        ? 'bg-blue-900 dark:bg-blue-600 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Engineer Passport QR</span>
                  </button>
                </div>
              )}

              <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setStickerFormat('standard')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                    stickerFormat === 'standard'
                      ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Standard (80×45mm)
                </button>
                <button
                  type="button"
                  onClick={() => setStickerFormat('compact')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                    stickerFormat === 'compact'
                      ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Compact (50×25mm)
                </button>
              </div>
            </div>

            {assets.length > 1 && (
              <div className="relative max-w-xs w-full">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter sticker batch..."
                  className="w-full pl-8 pr-3 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-blue-700"
                />
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <Info className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>
                {stickerMode === 'fault_portal'
                  ? 'Scanning opens your branded zero-login fault form pre-locked to this asset.'
                  : 'Scanning opens the internal Read-Only Asset Passport & PPM Schedule.'}
              </span>
            </div>
          </div>

          {/* Content Body */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50 dark:bg-slate-950/70 space-y-5 print:p-0 print:bg-white print:overflow-visible">
            {/* Notice Banner */}
            <div className="bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs text-teal-950 dark:text-teal-200 print:hidden">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>
                  {stickerMode === 'fault_portal'
                    ? 'Ready for adhesive vinyl labels (Avery 2×4 A4 sheet or thermal roll). Asset tags automatically detect open tickets to prevent duplicate callouts.'
                    : 'Ready for adhesive vinyl label sheets (Avery standard 2×4 grid or thermal roll). Each QR code opens the live CAFM maintenance passport.'}
                </span>
              </div>
            </div>

            {/* Grid of Printable Stickers */}
            <div
              className={`grid grid-cols-1 ${
                stickerFormat === 'compact' ? 'md:grid-cols-3 print:grid-cols-3' : 'md:grid-cols-2 print:grid-cols-2'
              } gap-5 print:gap-3 print:p-3`}
            >
              {filteredList.map((asset) => {
                const qr = qrMap[asset.id];
                const isCopied = copiedId === asset.id;
                const isFaultPortal = stickerMode === 'fault_portal' && Boolean(effectiveBranding);

                return (
                  <div
                    key={asset.id}
                    className="bg-white rounded-xl border-2 border-slate-900 dark:border-slate-600 shadow-md overflow-hidden flex flex-col justify-between print:break-inside-avoid print:shadow-none print:border-2 print:border-black"
                  >
                    {/* Sticker Top Header Bar */}
                    <div
                      className="px-3.5 py-2 flex items-center justify-between border-b-2 border-slate-900"
                      style={
                        isFaultPortal
                          ? { backgroundColor: headerBg, color: headerText }
                          : { backgroundColor: '#1E3A8A', color: '#FFFFFF' }
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isFaultPortal ? (
                          hasSafeLogo && effectiveBranding ? (
                            <img
                              src={effectiveBranding.logoUrl}
                              alt={effectiveBranding.companyName}
                              onError={() => setLogoFailed(true)}
                              className="w-5 h-5 rounded-xs bg-white p-0.5 object-contain shrink-0"
                            />
                          ) : (
                            <span
                              className="w-5 h-5 rounded-xs bg-white text-[9px] font-black flex items-center justify-center shrink-0"
                              style={{ color: headerBg }}
                            >
                              {companyMonogram || 'QR'}
                            </span>
                          )
                        ) : (
                          <img
                            src={BRAND_ICON_SRC}
                            alt={BRAND_NAME}
                            className="w-5 h-5 rounded-xs bg-white p-0.5 object-contain shrink-0"
                          />
                        )}
                        <span className="font-black text-xs tracking-wider uppercase truncate">
                          {isFaultPortal && effectiveBranding
                            ? effectiveBranding.companyName
                            : 'ESTATES CAFM'}
                        </span>
                      </div>
                      <span className="text-[9px] font-black tracking-widest uppercase bg-black/20 px-2 py-0.5 rounded shrink-0">
                        {isFaultPortal ? 'FAULT QR TAG' : 'ASSET PASSPORT'}
                      </span>
                    </div>

                    {/* Sticker Main Body */}
                    <div className="p-3.5 flex items-start gap-3.5 flex-1">
                      <div className="flex-1 space-y-1 text-xs min-w-0">
                        <div>
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                            ASSET TAG
                          </span>
                          <span className="text-sm font-black font-mono text-slate-950 block truncate">
                            {asset.assetCode}
                          </span>
                        </div>

                        <div>
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                            EQUIPMENT
                          </span>
                          <span className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                            {asset.assetDescription}
                          </span>
                        </div>

                        <div className="pt-0.5">
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                            LOCATION
                          </span>
                          <span className="text-[11px] font-bold text-slate-700 truncate block">
                            {asset.building} • {asset.location || 'Main Area'}
                          </span>
                        </div>

                        {!isFaultPortal && (
                          <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                asset.sfg20Tier === 'Statutory'
                                  ? 'bg-red-100 text-red-800 border border-red-300'
                                  : asset.sfg20Tier === 'Mandatory'
                                  ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                  : 'bg-slate-100 text-slate-700 border border-slate-300'
                              }`}
                            >
                              SFG20: {asset.sfg20Tier} ({asset.sfg20Code || 'GEN'})
                            </span>
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 border border-blue-200">
                              PPM: {asset.ppmFrequency}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Right QR Code */}
                      <div className="shrink-0 flex flex-col items-center justify-center p-1 bg-white border border-slate-300 rounded-lg shadow-2xs text-center">
                        {qr ? (
                          <img
                            src={qr}
                            alt={`QR for ${asset.assetCode}`}
                            className={stickerFormat === 'compact' ? 'w-20 h-20 object-contain' : 'w-24 h-24 object-contain'}
                          />
                        ) : (
                          <div className="w-24 h-24 bg-slate-100 flex items-center justify-center">
                            <QrCode className="w-6 h-6 text-slate-400 animate-pulse" />
                          </div>
                        )}
                        <span className="text-[8px] font-black text-slate-900 uppercase tracking-tight mt-1">
                          {isFaultPortal ? 'SCAN TO REPORT' : 'SCAN PASSPORT'}
                        </span>
                      </div>
                    </div>

                    {/* Printable CTA Footer Strip for Fault Portal Mode */}
                    {isFaultPortal && (
                      <div className="bg-slate-50 border-t border-slate-200 px-3.5 py-1.5 flex items-center justify-between text-[10px] font-bold text-slate-700">
                        <span>Scan to Report a Fault or Breakdown</span>
                        <span className="font-mono text-[9px] text-slate-500">
                          /{effectiveBranding?.tenantSlug}
                        </span>
                      </div>
                    )}

                    {/* Interactive Footer Actions (Hidden on Print) */}
                    <div className="bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-bold print:hidden">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePng(asset)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                          title="Download High-Resolution PNG Sticker"
                        >
                          <Download className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                          <span>PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyLink(asset)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                          title="Copy QR destination link"
                        >
                          {isCopied ? (
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                          )}
                          <span>{isCopied ? 'Copied' : 'Copy Link'}</span>
                        </button>
                      </div>

                      {isFaultPortal ? (
                        <button
                          type="button"
                          onClick={() => setPreviewAsset(asset)}
                          className="inline-flex items-center gap-1 text-[11px] font-black text-teal-800 dark:text-teal-300 hover:underline cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview Page</span>
                        </button>
                      ) : (
                        onViewPassport && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onViewPassport(asset);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-black text-blue-800 dark:text-blue-300 hover:underline cursor-pointer"
                          >
                            <span>Preview Passport</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Modal Footer (Hidden on Print) */}
          <div className="p-4 bg-white dark:bg-slate-900 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-bold">
              Showing <strong className="text-slate-900 dark:text-white">{filteredList.length}</strong> of{' '}
              <strong className="text-slate-900 dark:text-white">{assets.length}</strong> stickers
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black text-white bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Print Sticker Sheet</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 rounded-lg transition uppercase cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Live Customer Portal Preview Overlay */}
      {previewAsset && previewContext && effectiveBranding && (
        <div className="fixed inset-0 z-[70] bg-slate-950/90 overflow-y-auto print:hidden">
          <div className="sticky top-0 z-10 bg-slate-900 text-white px-4 py-2.5 border-b border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold min-w-0">
              <span className="px-2 py-0.5 rounded bg-teal-600 text-[10px] font-black uppercase tracking-wider shrink-0">
                LIVE PREVIEW
              </span>
              <span className="truncate text-slate-200 font-mono text-[11px]">
                {buildAssetPortalUrl(effectiveBranding.tenantSlug, previewAsset.id)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewAsset(null)}
              className="px-3 py-1 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-black cursor-pointer shrink-0"
            >
              Close Preview
            </button>
          </div>
          <BrandedPublicPortalPage
            routeParams={previewContext.routeParams}
            previewContext={{
              tenantId: tenantId || effectiveBranding.tenantId,
              branding: effectiveBranding,
              assetCard: previewContext.assetCard,
              activeAlert: previewContext.activeAlert,
            }}
            onReportSubmitted={onPublicReportSubmitted}
          />
        </div>
      )}
    </>
  );
};
